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
 let ready=false;for(let i=0;i<30;i++){try{ready=(await fetch(origin)).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 assert.ok(ready,"local gateway not ready");
 assert.equal((await call("/api/workspaces")).status,401);
 assert.equal((await call("/api/workspaces",{},"","http://evil.invalid")).status,403);
 const a=await call("/api/login",await fixture()),b=await call("/api/login",await fixture());
 assert.equal(a.status,200);assert.equal(b.status,200);assert.ok(a.cookie&&b.cookie&&a.cookie!==b.cookie);
 assert.equal("access_token" in a.data,false);
 const ws=await call("/api/workspaces",{},a.cookie);assert.equal(ws.status,200);assert.equal(ws.data.length,1);
 const w=ws.data[0].id;
 const firm=await call("/api/create-workspace",{name:"Synthetic firm"},a.cookie);assert.equal(firm.status,200);
 const matter=await call("/api/create-matter",{workspace:w,title:"חוזה סינתטי"},a.cookie);assert.equal(matter.status,200);
 const task=await call("/api/create-task",{workspace:w,matter:matter.data,title:"סקירת חוזה"},a.cookie);assert.equal(task.status,200);
 const view=await call("/api/workspace",{workspace:w},a.cookie);assert.equal(view.status,200);assert.equal(view.data.matters.length,1);assert.equal(view.data.resources.length,1);
 assert.equal((await call("/api/workspace",{workspace:w},b.cookie)).status,403);
 assert.equal((await call("/api/complete-task",{workspace:w,task:task.data},b.cookie)).status,403);
 assert.equal((await call("/api/search",{workspace:w,query:"חוזה"},b.cookie)).data.length,0);
 assert.equal((await call("/api/search",{workspace:w,query:"חוזה"},a.cookie)).data.length,2);
 assert.equal((await call("/api/complete-task",{workspace:w,task:task.data},a.cookie)).data,true);
 assert.equal((await call("/api/complete-task",{workspace:w,task:task.data},a.cookie)).data,false);
 assert.equal((await call("/api/compare",{workspace:w,old:task.data,new:matter.data},a.cookie)).status,403);
 assert.equal((await call("/api/logout",{},a.cookie)).status,200);
 assert.equal((await call("/api/workspaces",{},a.cookie)).status,401);
 assert.equal((await call("/api/workspaces",{},b.cookie)).status,200);
 console.log("Connected HTTP smoke passed: real Auth, scoped data, search, task mutation, denial and local logout.");
}finally{child.kill();}
