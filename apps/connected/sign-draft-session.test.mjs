import test from "node:test";
import assert from "node:assert/strict";
import {createDraftSession} from "./sign-draft-session.mjs";
const u=n=>"d1000000-0000-0000-0000-"+String(n).padStart(12,"0");
const scope={workspace:u(1),matter:u(2),version:u(3)},layout={recipients:[{id:u(4)}],fields:[]};
const receipt={status:"saved",draft:u(5),revision:1,draftDigest:"a".repeat(64),signable:false,replayed:true};
function session(){let n=10;return createDraftSession(scope,()=>u(n++));}
test("lost acknowledgment keeps the identical operation and freezes editing",()=>{
 const s=session();s.start(layout);const a=s.request();assert.deepEqual(s.request(),a);assert.throws(()=>s.edit(layout));assert.throws(()=>s.discard());
 assert.throws(()=>s.accept({...receipt,revision:2}));assert.deepEqual(s.request(),a);
 s.accept(receipt);assert.equal(s.view().dirty,false);assert.equal(s.view().revision,1);
 s.edit({...layout,fields:[{}]});assert.notEqual(s.request().operation,a.operation);
});
test("conflict retains local edits, never retries automatically",()=>{
 const s=session();s.start(layout);s.request();s.accept({status:"conflict",signable:false});assert.equal(s.view().dirty,true);assert.equal(s.view().conflict,true);assert.throws(()=>s.request());s.discard();assert.equal(s.view().layout,null);
});
test("scope mismatch rejected and teardown drops all data",()=>{
 const s=session();const r={...receipt,payload:{schema:"palma.sign.durable-draft.v1",draft:receipt.draft,workspace:scope.workspace,matter:scope.matter,sourceVersion:scope.version,documentSha256:"b".repeat(64),revision:1,layout,signable:false}};
 assert.throws(()=>s.load({...r,payload:{...r.payload,matter:u(99)}}));s.load(r);assert.equal(s.view().dirty,false);s.close();assert.equal(s.view().layout,null);assert.throws(()=>s.request());
});
