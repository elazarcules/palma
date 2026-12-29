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
 // Isolated adjacent appointments with preserved external buffers.
 async function create(start,end,before=0,after=0,acceptOverlap=false){
  const args={workspace:w,start,end,before,after};
  const pv=await call("/api/calendar-preview",args,a.cookie);
  const payload={...args,title:"Synthetic split appointment",request:randomUUID(),revision:pv.data.revision,acceptOverlap};
  const res=await call("/api/calendar-record",payload,a.cookie);assert.equal(res.data.status,"created");return {id:res.data.id,payload};
 }
 const one=await create("2027-02-03T10:00:00.000Z","2027-02-03T10:30:00.000Z",5,0);
 const two=await create("2027-02-03T10:30:00.000Z","2027-02-03T11:00:00.000Z",0,5);
 const pair={workspace:w,first:one.id,second:two.id,boundary:"2027-02-03T10:35:00.000Z"};
 const previewSplit=await call("/api/calendar-split-preview",pair,a.cookie);
 assert.equal(previewSplit.status,200);assert.equal(previewSplit.data.conflicts,0);
 assert.equal((await call("/api/calendar-split-preview",pair,b.cookie)).status,403);
 assert.equal((await call("/api/calendar-split-preview",{...pair,boundary:"2027-02-03T10:05:00.000Z"},a.cookie)).status,400);
 const request={...pair,request:randomUUID(),revision:previewSplit.data.revision,confirmed:true};
 assert.equal((await call("/api/calendar-split-apply",{...request,confirmed:false},a.cookie)).status,400);
 assert.equal((await call("/api/calendar-split-apply",request,b.cookie)).status,403);
 const other={...pair,boundary:"2027-02-03T10:25:00.000Z"};
 const otherPreview=await call("/api/calendar-split-preview",other,a.cookie);
 const raceSplit=await Promise.all([call("/api/calendar-split-apply",request,a.cookie),call("/api/calendar-split-apply",{...other,request:randomUUID(),revision:otherPreview.data.revision,confirmed:true},a.cookie)]);
 assert.deepEqual(raceSplit.map(x=>x.data.status).sort(),["applied","stale"]);
 const boundary=raceSplit[0].data.status==="applied"?pair.boundary:other.boundary;
 const dayScope={workspace:w,start:"2027-02-03T00:00:00.000Z",end:"2027-02-04T00:00:00.000Z"};
 const dayItems=(await call("/api/calendar-list",dayScope,a.cookie)).data.items;
 assert.equal(dayItems.length,2);assert.equal(new Date(dayItems[0].ends_at).toISOString(),boundary);assert.equal(new Date(dayItems[1].starts_at).toISOString(),boundary);
 assert.equal(dayItems[0].before_minutes,5);assert.equal(dayItems[1].after_minutes,5);
 assert.equal((await call("/api/calendar-record",one.payload,a.cookie)).data.status,"existing");
 assert.equal((await call("/api/calendar-record",two.payload,a.cookie)).data.status,"existing");
 const finalPair={...pair,boundary:"2027-02-03T10:40:00.000Z"};
 const finalPreview=await call("/api/calendar-split-preview",finalPair,a.cookie);
 const finalRequest={...finalPair,request:randomUUID(),revision:finalPreview.data.revision,confirmed:true};
 assert.equal((await call("/api/calendar-split-apply",finalRequest,a.cookie)).data.replayed,false);
 assert.equal((await call("/api/calendar-split-apply",finalRequest,a.cookie)).data.replayed,true);
 assert.equal((await call("/api/calendar-split-apply",{...finalRequest,boundary:pair.boundary},a.cookie)).status,400);
 const third=await create("2027-02-03T10:50:00.000Z","2027-02-03T11:10:00.000Z",0,0,true);
 const blocked=await call("/api/calendar-split-preview",pair,a.cookie);assert.equal(blocked.data.conflicts,1);
 assert.equal((await call("/api/calendar-split-apply",{...pair,request:randomUUID(),revision:blocked.data.revision,confirmed:true},a.cookie)).data.status,"conflict");
 await call("/api/calendar-cancel",{workspace:w,event:third.id,confirmed:true},a.cookie);
 assert.equal((await call("/api/calendar-split-apply",{...pair,request:randomUUID(),revision:blocked.data.revision,confirmed:true},a.cookie)).data.status,"stale");
 console.log("Calendar split: atomic adjacent appointments, conflict, stale race, original create and split replay.");
 // Move/resize uses the same owner lock as create, cancel and split.
 const event=await create("2027-02-05T10:00:00.000Z","2027-02-05T11:00:00.000Z",5,10);
 const proposal={workspace:w,event:event.id,mode:"move",start:"2027-02-05T12:00:00.000Z",end:"2027-02-05T13:00:00.000Z"};
 const alt={...proposal,start:"2027-02-05T14:00:00.000Z",end:"2027-02-05T15:00:00.000Z"};
 const pv=await call("/api/calendar-adjust-preview",proposal,a.cookie),av=await call("/api/calendar-adjust-preview",alt,a.cookie);
 assert.equal(pv.status,200);assert.equal(pv.data.conflicts,0);assert.equal(av.status,200);
 assert.equal((await call("/api/calendar-adjust-preview",proposal,b.cookie)).status,403);
 assert.equal((await call("/api/calendar-adjust-preview",{...proposal,end:"2027-02-05T13:05:00.000Z"},a.cookie)).status,400);
 const adj=[{...proposal,request:randomUUID(),revision:pv.data.revision,confirmed:true},{...alt,request:randomUUID(),revision:av.data.revision,confirmed:true}];
 assert.equal((await call("/api/calendar-adjust-apply",{...adj[0],confirmed:false},a.cookie)).status,400);
 assert.equal((await call("/api/calendar-adjust-apply",adj[0],b.cookie)).status,403);
 const rr=await Promise.all(adj.map(p=>call("/api/calendar-adjust-apply",p,a.cookie)));
 assert.deepEqual(rr.map(x=>x.data.status).sort(),["applied","stale"]);
 const win=adj[rr.findIndex(x=>x.data.status==="applied")];
 assert.equal((await call("/api/calendar-adjust-apply",win,a.cookie)).data.replayed,true);
 assert.equal((await call("/api/calendar-adjust-apply",{...win,mode:"resize_end"},a.cookie)).status,400);
 assert.equal((await call("/api/calendar-record",event.payload,a.cookie)).data.status,"existing");
 const resize={workspace:w,event:event.id,mode:"resize_end",start:win.start,end:new Date(Date.parse(win.end)+15*60000).toISOString()};
 const blocker=await create(new Date(Date.parse(win.end)+10*60000).toISOString(),new Date(Date.parse(win.end)+30*60000).toISOString());
 const rp=await call("/api/calendar-adjust-preview",resize,a.cookie);assert.equal(rp.data.conflicts,1);
 const ra={...resize,request:randomUUID(),revision:rp.data.revision,confirmed:true};
 assert.equal((await call("/api/calendar-adjust-apply",ra,a.cookie)).data.status,"conflict");
 await call("/api/calendar-cancel",{workspace:w,event:blocker.id,confirmed:true},a.cookie);
 assert.equal((await call("/api/calendar-adjust-apply",ra,a.cookie)).data.status,"stale");
 const fresh=await call("/api/calendar-adjust-preview",resize,a.cookie);assert.equal(fresh.data.conflicts,0);
 const applied=await call("/api/calendar-adjust-apply",{...resize,request:randomUUID(),revision:fresh.data.revision,confirmed:true},a.cookie);assert.equal(applied.data.status,"applied");
 const earlier={...resize,mode:"resize_start",start:new Date(Date.parse(win.start)-5*60000).toISOString()};
 const ep=await call("/api/calendar-adjust-preview",earlier,a.cookie);assert.equal(ep.status,200);
 assert.equal((await call("/api/calendar-adjust-apply",{...earlier,request:randomUUID(),revision:ep.data.revision,confirmed:true},a.cookie)).data.status,"applied");
 const updated=(await call("/api/calendar-list",{workspace:w,start:"2027-02-05T00:00:00.000Z",end:"2027-02-06T00:00:00.000Z"},a.cookie)).data.items;
 assert.equal(updated.length,1);assert.equal(new Date(updated[0].starts_at).toISOString(),earlier.start);assert.equal(new Date(updated[0].ends_at).toISOString(),earlier.end);
 assert.equal(updated[0].before_minutes,5);assert.equal(updated[0].after_minutes,10);
 assert.equal((await call("/api/calendar-adjust-apply",win,a.cookie)).data.replayed,true);
 assert.equal((await call("/api/calendar-record",event.payload,a.cookie)).data.status,"existing");
 console.log("Calendar adjustment: scoped move, both resize edges, conflict, race, replay and original create.");

 assert.equal((await call("/api/logout",{},a.cookie)).status,200);
 assert.equal((await call("/api/calendar-list",scope,a.cookie)).status,401);
 console.log("Calendar local HTTP smoke: concurrent conflict recheck, replay, acknowledgement, cancellation, scope and logout");
}finally{child.kill();await new Promise(resolve=>{if(child.exitCode!==null||child.signalCode!==null)resolve();else child.once("exit",resolve);});}
