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
 const user=await fixture(),a=await call("/api/login",user),a2=await call("/api/login",user),b=await call("/api/login",await fixture());
 assert.equal(a.status,200);assert.equal(a2.status,200);assert.equal(b.status,200);
 const w=(await call("/api/workspaces",{},a.cookie)).data[0].id;
 const firm=await call("/api/create-workspace",{name:"Synthetic second scope"},a.cookie);assert.equal(firm.status,200);const w2=firm.data;
 const snapshot=async(workspace=w,cookie=a.cookie)=>{const r=await call("/api/time-snapshot",{workspace},cookie);assert.equal(r.status,200);return r.data;};
 const cmd=(command,revision,session=null,workspace=w)=>({workspace,command,revision,session,operation:randomUUID()});
 const send=(args,cookie=a.cookie)=>call("/api/time-command",args,cookie);
 assert.equal((await call("/api/time-snapshot",{workspace:w})).status,401);
 assert.equal((await call("/api/time-snapshot",{workspace:w},b.cookie)).status,403);
 assert.equal((await snapshot()).state,"idle");
 const start=cmd("start",0),alternate=cmd("start",0,null,w2);
 const race=await Promise.all([send(start),send(alternate,a2.cookie)]);
 for(const r of race)assert.equal(r.status,200);
 assert.deepEqual(race.map(r=>r.data.status).sort(),["committed","conflict"]);
 const winner=race[0].data.status==="committed"?start:alternate,scope=winner.workspace,other=scope===w?w2:w;
 const receipt=race.find(r=>r.data.status==="committed").data,id=receipt.session;
 assert.equal((await send(winner,a2.cookie)).data.replayed,true);
 assert.equal((await snapshot(other)).state,"blocked");
 assert.equal((await snapshot(other)).session,undefined);
 assert.equal((await send({...winner,workspace:other})).status,400);
 assert.equal((await send(cmd("pause",1,id,scope),b.cookie)).status,403);
 await new Promise(r=>setTimeout(r,80));
 const pause=cmd("pause",1,id,scope),paused=(await send(pause,a2.cookie)).data;
 assert.equal(paused.state,"paused");assert.ok(paused.accumulated_ms>0);
 assert.equal((await snapshot(scope)).anchor,null);
 await new Promise(r=>setTimeout(r,80));
 assert.equal((await snapshot(scope)).accumulated_ms,paused.accumulated_ms);
 assert.equal((await send(cmd("finish",1,id,scope))).data.status,"conflict");
 const resume=(await send(cmd("resume",2,id,scope))).data;assert.equal(resume.state,"running");
 await new Promise(r=>setTimeout(r,80));
 const stop=cmd("finish",3,id,scope),stop2=cmd("finish",3,id,scope);
 const ended=await Promise.all([send(stop),send(stop2,a2.cookie)]);
 assert.deepEqual(ended.map(r=>r.data.status).sort(),["committed","conflict"]);
 const finish=ended.find(r=>r.data.status==="committed").data,finished=ended[0].data.status==="committed"?stop:stop2;
 assert.equal(finish.draft,id);assert.ok(finish.accumulated_ms>paused.accumulated_ms);
 assert.equal((await send(finished)).data.replayed,true);
 const drafts=(await call("/api/time-drafts",{workspace:scope},a2.cookie)).data;
 assert.equal(drafts.length,1);assert.equal(drafts[0].id,id);assert.equal(drafts[0].raw_ms,finish.accumulated_ms);
 assert.equal((await call("/api/time-drafts",{workspace:other},a.cookie)).data.length,0);
 assert.equal((await snapshot(scope)).state,"idle");
 assert.equal((await send(cmd("start",0,null,scope))).data.status,"conflict");
 const next=(await send(cmd("start",4,null,scope))).data;assert.equal(next.state,"running");
 assert.equal((await send(cmd("finish",5,id,scope))).data.status,"conflict");
 assert.equal((await send(cmd("finish",5,next.session,scope))).data.status,"committed");
 assert.equal((await call("/api/logout",{},a.cookie)).status,200);
 assert.equal((await call("/api/time-snapshot",{workspace:scope},a.cookie)).status,401);
 console.log("Palma Time local HTTP: actor-wide race, replay, pause, resume, stale session, one draft and isolation");
}finally{child.kill();await new Promise(resolve=>{if(child.exitCode!==null||child.signalCode!==null)resolve();else child.once("exit",resolve);});}
