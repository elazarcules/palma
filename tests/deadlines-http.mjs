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
 const m=await call("/api/create-matter",{workspace:w,title:"Deadline fixture"},a.cookie);assert.equal(m.status,200);
 const args={workspace:w,matter:m.data,title:"Synthetic response",due:"2027-01-10",source:"Synthetic decision 2",request:"aa000000-0000-4000-8000-000000000021"};
 const scope={workspace:w,matter:m.data};
 assert.equal((await call("/api/deadlines",scope)).status,401);
 assert.equal((await call("/api/deadlines",scope,b.cookie)).status,403);
 assert.equal((await call("/api/record-deadline",args,a.cookie,"http://evil.invalid")).status,403);
 assert.equal((await call("/api/record-deadline",args,b.cookie)).status,403);
 assert.equal((await call("/api/record-deadline",{...args,due:"tomorrow"},a.cookie)).status,400);
 assert.equal((await call("/api/record-deadline",{...args,source:""},a.cookie)).status,400);
 const writes=await Promise.all([call("/api/record-deadline",args,a.cookie),call("/api/record-deadline",args,a.cookie)]);
 assert.equal(writes[0].status,200);assert.equal(writes[1].status,200);assert.equal(writes[0].data,writes[1].data);
 const d=writes[0].data;
 assert.equal((await call("/api/record-deadline",{...args,due:"2027-01-11"},a.cookie)).status,400);
 let view=await call("/api/deadlines",scope,a.cookie);assert.equal(view.status,200);assert.equal(view.data.items.length,1);assert.equal(view.data.items[0].verified_at,null);
 assert.equal((await call("/api/verify-deadline",{...scope,deadline:d},a.cookie)).status,400);
 assert.equal((await call("/api/verify-deadline",{...scope,deadline:d,confirmed:true},b.cookie)).status,403);
 assert.equal((await call("/api/verify-deadline",{...scope,deadline:d,confirmed:true},a.cookie)).data,true);
 assert.equal((await call("/api/verify-deadline",{...scope,deadline:d,confirmed:true},a.cookie)).data,false);
 view=await call("/api/deadlines",scope,a.cookie);assert.equal(view.data.items[0].due_date,args.due);assert.ok(view.data.items[0].verified_at);assert.equal(view.data.next,null);
 assert.equal((await call("/api/logout",{},a.cookie)).status,200);
 assert.equal((await call("/api/deadlines",scope,a.cookie)).status,401);
 console.log("Manual deadline HTTP smoke: scoped recording, retry, verification, denial and logout");
}finally{child.kill();await new Promise(resolve=>{if(child.exitCode!==null||child.signalCode!==null)resolve();else child.once("exit",resolve);});}
