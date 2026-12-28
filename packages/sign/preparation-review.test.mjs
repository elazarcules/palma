import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {reviewPreparation} from "./preparation-review.mjs";
const hash=v=>createHash("sha256").update(v).digest("hex");
const now=1000,doc="a".repeat(64);
const recipient={id:"r",principalId:"p",stage:1,profile:"certified_personal"};
const field={id:"f",recipientId:"r",page:1,x:100000,y:200000,width:300000,height:400000,type:"signature",required:true};
const draft={schema:"palma.sign.durable-draft.v1",draft:"e",workspace:"w",matter:"m",document:"d",sourceVersion:"v",documentSha256:doc,revision:2,layout:{recipients:[recipient],fields:[field]},signable:false};
const storedText=JSON.stringify(draft),draftDigest=hash(storedText);
const integrity={policy:"palma.integrity.v1",source_bytes:100,digests:{"sha-256":doc,"sha-512":"b".repeat(128),"sha3-512":"c".repeat(128)}};
const geometrySource={signable:false,sourceIntegrity:integrity,geometryInput:{versionId:"v",documentSha256:doc,pages:[{page:1,mediaBox:["0","0","600","800"],cropBox:["10","20","210","420"],rotation:90,userUnit:"1"}]}};
const trusted={authenticated:true,authorized:true,sessionRevoked:false,sessionExpiresAt:3000,actorId:"owner",workspaceId:"w",matterId:"m",documentId:"d",envelopeId:"e",envelopeState:"draft",revision:2,draftDigest,versionId:"v",documentSha256:doc,readyVersion:true,pageCount:1,sourceIntegrity:integrity,legalPolicyApproved:true,policyRevision:"policy-1",expiresAt:2000,approvedRecipients:[{...recipient,minimumPadesProfile:"B-LT"}]};
const run=(patch={})=>reviewPreparation({storedText,draftDigest,geometrySource,trusted,now,...patch});
test("bind exact durable revision, source, geometry, policy and field placement without signing authority",()=>{
 const r=run();assert.equal(r.status,"reviewed_reference");assert.equal(r.signable,false);assert.equal(r.review.signable,false);assert.equal(r.review.draftDigest,draftDigest);assert.equal(r.review.candidate.revision,3);assert.equal(r.review.requiredProfiles[0].minimumPadesProfile,"B-LT");
 assert.deepEqual(r.review.placements[0].rect,["50000000000000","60000000000000","130000000000000","180000000000000"]);
 assert.equal(r.reviewSha256,hash(JSON.stringify(r.review)));assert.ok(Object.isFrozen(r.review.placements[0]));assert.equal(run().reviewSha256,r.reviewSha256);
});
test("changed stored bytes, stale revision, source manifest and geometry substitution fail closed",()=>{
 assert.equal(run({storedText:storedText+" "}).reason,"draft_integrity");
 assert.equal(run({trusted:{...trusted,revision:3}}).reason,"stale_draft");
 assert.equal(run({trusted:{...trusted,documentId:"other"}}).reason,"stale_draft");
 assert.equal(run({geometrySource:{...geometrySource,geometryInput:{...geometrySource.geometryInput,versionId:"other"}}}).reason,"geometry_scope");
 assert.equal(run({geometrySource:{...geometrySource,sourceIntegrity:{...integrity,source_bytes:101}}}).reason,"source_manifest");
 assert.equal(run({trusted:{...trusted,pageCount:2}}).reason,"page_count");
});
test("no fallback for authorization, legal policy or required cryptographic profile",()=>{
 for(const patch of [{authorized:false},{sessionRevoked:true},{legalPolicyApproved:false},{approvedRecipients:[recipient]},{approvedRecipients:[{...recipient,minimumPadesProfile:"none"}]}]){
 const r=run({trusted:{...trusted,...patch}});assert.equal(r.status,"rejected");assert.equal(r.signable,false);}
});
test("geometry and minimum policy changes alter review identity",()=>{
 const g={...geometrySource,geometryInput:{...geometrySource.geometryInput,pages:[{...geometrySource.geometryInput.pages[0],rotation:0}]}};
 assert.notEqual(run({geometrySource:g}).reviewSha256,run().reviewSha256);
 assert.notEqual(run({trusted:{...trusted,approvedRecipients:[{...recipient,minimumPadesProfile:"B-LTA"}]}}).reviewSha256,run().reviewSha256);
});
test("out of bounds fields rejected even with consistent stored digest",()=>{
 const changed=JSON.stringify({...draft,layout:{...draft.layout,fields:[{...field,page:2}]}});
 const digest=hash(changed);assert.equal(run({storedText:changed,draftDigest:digest,trusted:{...trusted,draftDigest:digest}}).reason,"invalid_field");
});

test("unknown integrity policy or unsupported manifest shape rejected even if both copies agree",()=>{
 for(const m of [{...integrity,policy:"fixture"},{...integrity,source_bytes:0},{...integrity,digests:{...integrity.digests,extra:"x"}}])assert.equal(run({trusted:{...trusted,sourceIntegrity:m},geometrySource:{...geometrySource,sourceIntegrity:m}}).reason,"source_manifest");
});
