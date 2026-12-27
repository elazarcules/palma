import test from "node:test";
import assert from "node:assert/strict";
import {createModel,WORKSPACES,diffClauses} from "./model.mjs";
import {executeReviewed,propose} from "../../packages/omnisurface/engine.mjs";
test("deterministic diff marks numeric changes",()=>{const m=createModel(),[a,b]=m.read("personal").documents,r=diffClauses(a,b);assert.equal(r.length,3);assert.equal(r.filter(x=>x.numeric).length,2);assert.deepEqual(diffClauses(a,a),[]);});
test("comparison runs via existing reviewed adapter",async()=>{const m=createModel(),[a,b]=m.read("personal").documents,w=WORKSPACES.personal,c={workspace:w,locked:false,mode:"normal",selection:[a,b].map(x=>({kind:"version",id:x.id,workspace:w}))};const r=await executeReviewed({id:"document.compare",context:c,review:propose("document.compare",c),confirmed:true},(n,p)=>m.rpc("personal",n,p));assert.equal(r.status,"accepted");assert.equal(m.read("personal").comparisons[0].changes.length,3);assert.equal(m.read("firm").comparisons.length,0);});
test("foreign workspace rejected",()=>{const m=createModel(),a=m.read("firm").documents[0],b=m.read("personal").documents[0];assert.throws(()=>m.rpc("personal","palma_request_comparison_in_workspace",{p_workspace:WORKSPACES.personal,p_old:a.id,p_new:b.id}));});
test("task completion idempotent and isolated",()=>{const m=createModel(),t=m.read("personal").tasks[0],p={p_workspace:WORKSPACES.personal,p_resource:t.id};assert.equal(m.rpc("personal","palma_complete_task",p),true);assert.equal(m.rpc("personal","palma_complete_task",p),false);assert.equal(m.read("firm").tasks[0].done,false);});
test("capture attaches a synthetic document once",()=>{const m=createModel(),i=m.read("personal").inbox[0];assert.equal(m.capture("personal",i.id),true);assert.equal(m.capture("personal",i.id),false);assert.equal(m.read("personal").documents.length,4);});
test("create and reset do not modify other workspace",()=>{const m=createModel();m.createMatter("personal");assert.equal(m.read("personal").matters.length,3);assert.equal(m.read("firm").matters.length,2);m.reset("personal");assert.equal(m.read("personal").matters.length,2);});
test("read cannot mutate data",()=>{const m=createModel(),s=m.read("personal");s.tasks[0].done=true;assert.equal(m.read("personal").tasks[0].done,false);});
test("unknown RPC rejected",()=>{assert.throws(()=>createModel().rpc("personal","arbitrary",{p_workspace:WORKSPACES.personal}));});
test("all creation and linking journeys are atomic and use stable many-to-many relationships",()=>{
 const model=createModel(),scope="personal",baseline=model.read(scope),firm=model.read("firm");
 const first=baseline.people[0].id,matter=baseline.matters[0].id;
 const preview=model.previewPractice(scope,{matter:"new",client:"new"});
 assert.deepEqual(preview,{matter:"תיק דמה חדש",client:"לקוח דמה חדש"});assert.deepEqual(model.read(scope),baseline);
 const a=model.commitPractice(scope,{matter:"none",client:"new"}),b=model.commitPractice(scope,{matter:"new",client:"none"});
 assert.equal(a.matterId,null);assert.equal(b.clientId,null);
 const both=model.commitPractice(scope,{matter:"new",client:"new"});
 const existingClient=model.commitPractice(scope,{matter:"new",client:first});
 const existingMatter=model.commitPractice(scope,{matter,client:"new"});
 assert.ok(model.commitPractice(scope,{matter:b.matterId,client:a.clientId}));
 assert.ok(model.commitPractice(scope,{matter,client:a.clientId}));
 const data=model.read(scope);
 assert.ok(data.people.find(p=>p.id===a.clientId).matterIds.includes(b.matterId));
 assert.equal(data.people.find(p=>p.id===a.clientId).matterIds.length,2);
 assert.ok(data.matters.find(m=>m.id===matter).clientIds.includes(existingMatter.clientId));
 assert.ok(data.matters.find(m=>m.id===both.matterId).clientIds.includes(both.clientId));
 assert.ok(data.people.find(p=>p.id===first).matterIds.includes(existingClient.matterId));
 for(const invalid of [null,[],{}, {matter:"new",client:firm.people[0].id},{matter:firm.matters[0].id,client:"new"},{matter:"new",client:baseline.people[2].id},{matter,client:first},{matter:"none",client:first},{matter,client:"none"}]){
  assert.equal(model.previewPractice(scope,invalid),null);assert.equal(model.commitPractice(scope,invalid),null);
 }
 assert.deepEqual(model.read(scope),data);assert.deepEqual(model.read("firm"),firm);
 data.links.length=0;assert.ok(model.read(scope).links.length>0);
 model.reset(scope);assert.deepEqual(model.read(scope),baseline);
});
