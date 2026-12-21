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
 assert.ok(ready);
 const a=await call("/api/login",await fixture()),b=await call("/api/login",await fixture());
 assert.equal(a.status,200);assert.equal(b.status,200);
 const firm=await call("/api/create-workspace",{name:"Intake synthetic firm"},a.cookie);
 assert.equal(firm.status,200);const w=firm.data;
 const args={workspace:w,title:"תיק בדיקה",clientName:"לקוח סינתטי",request:"aa000000-0000-4000-8000-000000000001"};
 assert.equal((await call("/api/create-client-matter",args)).status,401);
 assert.equal((await call("/api/create-client-matter",args,a.cookie,"http://evil.invalid")).status,403);
 assert.equal((await call("/api/create-client-matter",args,b.cookie)).status,403);
 assert.equal((await call("/api/create-client-matter",{...args,request:"invalid"},a.cookie)).status,400);
 assert.equal((await call("/api/create-client-matter",{...args,clientName:""},a.cookie)).status,400);
 const results=await Promise.all([call("/api/create-client-matter",args,a.cookie),call("/api/create-client-matter",args,a.cookie)]);
 assert.equal(results[0].status,200);assert.equal(results[1].status,200);
 assert.equal(results[0].data,results[1].data);
 const m=results[0].data;
 assert.equal((await call("/api/create-client-matter",{...args,clientName:"Different"},a.cookie)).status,400);
 const view=await call("/api/workspace",{workspace:w},a.cookie);
 assert.equal(view.status,200);assert.equal(view.data.matters.length,1);
 assert.deepEqual(view.data.intakes,[{matter_id:m,client_name:args.clientName}]);
 const core=await call("/api/workspace-core",{workspace:w},a.cookie);
 assert.equal(core.status,200);assert.deepEqual(core.data.intakes,view.data.intakes);
 assert.equal((await call("/api/workspace-core",{workspace:w},b.cookie)).status,403);
 assert.equal((await call("/api/workspace",{workspace:w},b.cookie)).status,403);
 const task=await call("/api/create-task",{workspace:w,matter:m,title:"סקירת קליטה"},a.cookie);
 assert.equal(task.status,200);
 assert.equal((await call("/api/complete-task",{workspace:w,task:task.data},a.cookie)).data,true);
 assert.equal((await call("/api/logout",{},a.cookie)).status,200);
 assert.equal((await call("/api/create-client-matter",args,a.cookie)).status,401);
 console.log("Intake HTTP: atomic matter flow, concurrent retry, isolation, denial and logout.");
}finally{child.kill();await new Promise(resolve=>{if(child.exitCode!==null||child.signalCode!==null)resolve();else child.once("exit",resolve);});}
