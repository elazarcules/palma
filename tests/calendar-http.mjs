// Run against a disposable LOCAL Supabase stack only. Admin key is fixture-only.
import assert from "node:assert/strict";
import {execFileSync,spawn} from "node:child_process";
import {randomBytes} from "node:crypto";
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
 const args={workspace:w,start:"2027-02-01T10:00:00.000Z",end:"2027-02-01T11:00:00.000Z",before:0,after:10};
 const scope={workspace:w,start:"2027-02-01T00:00:00.000Z",end:"2027-02-02T00:00:00.000Z"};
 assert.equal((await call("/api/calendar-list",scope)).status,401);
 assert.equal((await call("/api/calendar-preview",args,b.cookie)).status,403);
 assert.equal((await call("/api/calendar-preview",{...args,start:"2027-02-30T10:00:00.000Z"},a.cookie)).status,400);
 const preview=await call("/api/calendar-preview",args,a.cookie);assert.equal(preview.status,200);assert.equal(preview.data.count,0);
 const first={...args,title:"Synthetic booking",request:"aa000000-0000-4000-8000-000000000031",revision:preview.data.revision,acceptOverlap:false};
 const second={...first,request:"aa000000-0000-4000-8000-000000000032"};
 assert.equal((await call("/api/calendar-record",first,a.cookie,"http://evil.invalid")).status,403);
 const race=await Promise.all([call("/api/calendar-record",first,a.cookie),call("/api/calendar-record",second,a.cookie)]);
 for(const r of race)assert.equal(r.status,200);
 assert.deepEqual(race.map(x=>x.data.status).sort(),["created","stale"]);
 const winner=race.findIndex(x=>x.data.status==="created"),id=race[winner].data.id,winning=winner===0?first:second;
 assert.equal((await call("/api/calendar-record",winning,a.cookie)).data.status,"existing");
 const next=await call("/api/calendar-preview",args,a.cookie);assert.equal(next.data.count,1);
 const conflict={...first,request:"aa000000-0000-4000-8000-000000000033",revision:next.data.revision};
 assert.equal((await call("/api/calendar-record",conflict,a.cookie)).data.status,"conflict");
 const accepted=await call("/api/calendar-record",{...conflict,acceptOverlap:true},a.cookie);assert.equal(accepted.data.status,"created");
 assert.equal((await call("/api/calendar-list",scope,a.cookie)).data.items.length,2);
 assert.equal((await call("/api/calendar-cancel",{workspace:w,event:id,confirmed:true},b.cookie)).status,403);
 assert.equal((await call("/api/calendar-cancel",{workspace:w,event:id},a.cookie)).status,400);
 assert.equal((await call("/api/calendar-cancel",{workspace:w,event:id,confirmed:true},a.cookie)).data,true);
 assert.equal((await call("/api/calendar-cancel",{workspace:w,event:id,confirmed:true},a.cookie)).data,false);
 assert.equal((await call("/api/calendar-record",winning,a.cookie)).data.status,"cancelled");
 assert.equal((await call("/api/calendar-list",scope,a.cookie)).data.items.length,1);
 assert.equal((await call("/api/logout",{},a.cookie)).status,200);
 assert.equal((await call("/api/calendar-list",scope,a.cookie)).status,401);
 console.log("Calendar local HTTP smoke: concurrent conflict recheck, replay, acknowledgement, cancellation, scope and logout");
}finally{child.kill();await new Promise(resolve=>{if(child.exitCode!==null||child.signalCode!==null)resolve();else child.once("exit",resolve);});}
