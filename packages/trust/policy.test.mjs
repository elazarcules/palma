import test from "node:test";
import assert from "node:assert/strict";
import {binding,evaluate,projectResource} from "./policy.mjs";
const now=1000000;
const base={actor:"a",sessionId:"session-a",workspace:"w",authenticated:true,authorized:true,sessionRevoked:false,sessionExpiresAt:now+10000};
const params={version_id:"v1",recipient:"principal-b",scope:"view",expires_at:"2026-12-21T00:00:00Z"};
const run=(action="share.confirm",p=params,t=base)=>evaluate({action,params:p,trusted:t,now});
function proof(action="share.confirm",p=params,t=base,assurance="user_verified"){
 return {id:"proof",binding:binding(action,p,t),verifiedAt:now-1000,expiresAt:now+1000,consumed:false,assurance};
}
test("routine task list needs no step up",()=>assert.equal(run("task.list",{}).decision,"allow"));
test("unknown capability denied",()=>assert.equal(run("unknown",{}).decision,"deny"));
test("prototype property is not a capability",()=>assert.equal(run("toString",{}).decision,"deny"));
test("permission deny precedes valid proof",()=>assert.equal(run(undefined,params,{...base,authorized:false,verifiedProof:proof()}).decision,"deny"));
test("revoked or expired session denied",()=>{for(const patch of [{sessionRevoked:true},{sessionExpiresAt:now}])assert.equal(run(undefined,params,{...base,...patch}).decision,"deny")});
test("share requires verified fresh proof",()=>assert.equal(run().decision,"step_up"));
test("valid proof requires atomic consumption",()=>assert.equal(run(undefined,params,{...base,verifiedProof:proof()}).decision,"allow_after_atomic_consume"));
test("changed recipient scope version expiry invalidates proof",()=>{for(const k of Object.keys(params))assert.equal(run(undefined,{...params,[k]:"changed"},{...base,verifiedProof:proof()}).decision,"step_up")});
test("proof cannot cross session actor or workspace",()=>{for(const k of ["actor","sessionId","workspace"])assert.equal(run(undefined,params,{...base,[k]:"other",verifiedProof:proof()}).decision,"step_up")});
test("stale future expired or consumed proof rejected",()=>{for(const p of [{verifiedAt:now-120001},{verifiedAt:now+1},{expiresAt:now},{consumed:true}])assert.equal(run(undefined,params,{...base,verifiedProof:{...proof(),...p}}).decision,"step_up")});
test("critical action requires independent verified factor",()=>{const action="workspace.export",p={export_id:"e"};assert.equal(run(action,p,{...base,verifiedProof:proof(action,p)}).decision,"step_up");assert.equal(run(action,p,{...base,verifiedProof:proof(action,p,base,"independent_verified")}).decision,"allow_after_atomic_consume")});
test("missing or extra binding fields denied",()=>{assert.equal(run(undefined,{}).decision,"deny");assert.equal(run(undefined,{...params,extra:"x"}).decision,"deny")});
const row={id:"opaque",title:"Secret client",status:"open",body:"Secret text",amount:500,notes:"Private"};
const options={mode:"normal",surface:"workspace",authorized:true,classification:"ordinary"};
test("public mode does not return sensitive fields",()=>{const p=projectResource(row,{...options,mode:"public"});assert.deepEqual(p,{id:"opaque",label:"פריט עבודה",state:"open",redacted:true});});
test("notifications recents and locked state carry no identifiers",()=>{for(const patch of [{surface:"notification"},{surface:"recents"},{locked:true}])assert.deepEqual(projectResource(row,{...options,...patch}),{label:"Palma",redacted:true})});
test("confidential requires reveal, restricted always redacted in reference",()=>{assert.equal(projectResource(row,{...options,classification:"confidential"}).redacted,true);assert.equal(projectResource(row,{...options,classification:"confidential",explicitReveal:true}).label,row.title);assert.equal(projectResource(row,{...options,classification:"restricted",explicitReveal:true}).redacted,true)});
test("screen share redacted even in normal mode",()=>assert.equal(projectResource(row,{...options,surface:"screen_share"}).redacted,true));
test("unknown mode classification and surface fail closed",()=>{for(const p of [{mode:"x"},{classification:"x"},{surface:"x"}])assert.deepEqual(projectResource(row,{...options,...p}),{label:"Palma",redacted:true})});
test("authorization required and no raw row spreading",()=>{assert.equal(projectResource(row,{...options,authorized:false}),null);const p=projectResource(row,options);assert.equal(p.label,row.title);for(const k of ["body","amount","notes"])assert.equal(k in p,false)});

test("signing actions require exact operation binding and central assurance",()=>{
 const p={ceremony_sha256:"a".repeat(64)};
 const action="sign.intent.confirm";
 assert.equal(run(action,p).decision,"step_up");
 assert.equal(run(action,p,{...base,verifiedProof:proof(action,p)}).decision,"allow_after_atomic_consume");
 assert.equal(run(action,p,{...base,verifiedProof:{...proof(action,p),verifiedAt:now-60001}}).decision,"step_up");
 const personal="sign.personal.confirm",q={...p,provider_id:"provider",credential_id:"credential"};
 assert.equal(run(personal,q,{...base,verifiedProof:proof(action,p)}).decision,"step_up");
 assert.equal(run(personal,q,{...base,verifiedProof:proof(personal,q)}).decision,"step_up");
 assert.equal(run(personal,q,{...base,verifiedProof:proof(personal,q,base,"independent_verified")}).decision,"allow_after_atomic_consume");
 assert.equal(run(personal,{...q,credential_id:"other"},{...base,verifiedProof:proof(personal,q,base,"independent_verified")}).decision,"step_up");
});
