// Run against a disposable LOCAL Supabase stack only. Admin key is fixture-only.
import assert from "node:assert/strict";
import {execFileSync,spawn} from "node:child_process";
import {randomBytes,randomUUID} from "node:crypto";
const info=execFileSync("supabase",["status","-o","env"],{encoding:"utf8"});
function val(k){const match=info.match(new RegExp("^"+k+"=(.*)$","m"));if(!match)throw Error("Missing local key "+k);return match[1].trim().replace(/^"|"$/g,"");}
const anon=val("ANON_KEY"),admin=val("SERVICE_ROLE_KEY"),origin="http://127.0.0.1:4174";
const child=spawn(process.execPath,["apps/connected/server.mjs"],{env:{PATH:process.env.PATH,PALMA_LOCAL_ANON_KEY:anon},stdio:["ignore","ignore","ignore"]});
async function call(path,p={},cookie="",o=origin){
 let r=await fetch(origin+path,{method:"POST",headers:{"Content-Type":"application/json",Origin:o,Cookie:cookie},body:JSON.stringify(p)});
 return {status:r.status,data:await r.json(),cookie:r.headers.get("set-cookie")?.split(";")[0]};
}
async function fixture(){
 let email="palma-"+randomBytes(8).toString("hex")+"@example.invalid",password=randomBytes(24).toString("hex");
 const r=await fetch("http://127.0.0.1:54321/auth/v1/admin/users",{method:"POST",headers:{apikey:admin,Authorization:"Bearer "+admin,"Content-Type":"application/json"},body:JSON.stringify({email,password,email_confirm:true})});
 assert.equal(r.ok,true,"fixture account creation failed");return {email,password};
}
try{
 let ready=false;for(let i=0;i<30;i++){try{ready=(await fetch(origin)).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
 const a=await call("/api/login",await fixture()),b=await call("/api/login",await fixture());
 assert.equal(a.status,200);assert.equal(b.status,200);
 const w=(await call("/api/workspaces",{},a.cookie)).data[0].id;
 const args={workspace:w,kind:"activity",command:"start",revision:0,confirmed:true};
 const first={...args,request:"aa000000-0000-4000-8000-000000000071"},second={...args,request:"aa000000-0000-4000-8000-000000000072"};
 assert.equal((await call("/api/worktime-state",{workspace:w})).status,401);
 assert.equal((await call("/api/worktime-state",{workspace:w},b.cookie)).status,403);
 assert.equal((await call("/api/worktime-command",{...first,confirmed:false},a.cookie)).status,400);
 assert.equal((await call("/api/worktime-command",first,a.cookie,"http://evil.invalid")).status,403);
 const race=await Promise.all([call("/api/worktime-command",first,a.cookie),call("/api/worktime-command",second,a.cookie)]);
 for(const r of race)assert.equal(r.status,200);
 assert.deepEqual(race.map(x=>x.data.status).sort(),["applied","stale"]);
 const winner=race[0].data.status==="applied"?first:second;
 const replay=await call("/api/worktime-command",winner,a.cookie);assert.equal(replay.data.replayed,true);assert.equal(replay.data.revision,1);
 const state=await call("/api/worktime-state",{workspace:w},a.cookie);assert.equal(state.data.activity.state,"running");
 const stop=await call("/api/worktime-command",{...args,command:"stop",revision:1,request:"aa000000-0000-4000-8000-000000000073"},a.cookie);
 assert.equal(stop.status,200);assert.equal(stop.data.status,"applied");assert.equal(stop.data.state,"idle");
 const again=await call("/api/worktime-state",{workspace:w},a.cookie);assert.equal(again.data.activity.revision,2);
 // Race the two API generations using a common actor lock: exactly one activity can start.
 const mixed=await Promise.all([call("/api/time-command",{workspace:w,session:null,operation:randomUUID(),command:"start",revision:0},a.cookie),call("/api/worktime-command",{...args,revision:2,request:randomUUID()},a.cookie)]);
 assert.ok(mixed.every(r=>r.status===200));
 if(mixed[0].data.status==="committed"){
  assert.equal(mixed[1].data.status,"other_activity");
  assert.equal((await call("/api/worktime-state",{workspace:w},a.cookie)).data.other_activity,true);
  assert.equal((await call("/api/time-command",{workspace:w,session:mixed[0].data.session,operation:randomUUID(),command:"finish",revision:1},a.cookie)).data.status,"committed");
 }else{
  assert.equal(mixed[0].data.status,"conflict");assert.equal(mixed[1].data.status,"applied");
  const blocked=(await call("/api/time-snapshot",{workspace:w},a.cookie)).data;assert.equal(blocked.state,"blocked");assert.equal(blocked.session,undefined);
  assert.equal((await call("/api/worktime-command",{...args,command:"stop",revision:3,request:randomUUID()},a.cookie)).data.status,"applied");
 }
 assert.equal((await call("/api/logout",{},a.cookie)).status,200);
 assert.equal((await call("/api/worktime-state",{workspace:w},a.cookie)).status,401);
 console.log("Worktime local HTTP smoke: concurrent start, replay, stop, scope and logout");
}finally{child.kill();await new Promise(resolve=>{if(child.exitCode!==null||child.signalCode!==null)resolve();else child.once("exit",resolve);});}
