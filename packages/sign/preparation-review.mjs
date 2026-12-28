// Server-side review reference only. Never expose as an authorization or signing endpoint.
import {createHash} from "node:crypto";
import {geometryManifest,mapField} from "./geometry.mjs";
import {prepareEnvelope} from "./envelope.mjs";
const sha=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const hash=v=>createHash("sha256").update(v,"utf8").digest("hex");
const keys=(o,k)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const freeze=o=>{if(o&&typeof o==="object"&&!Object.isFrozen(o)){for(const v of Object.values(o))freeze(v);Object.freeze(o)}return o;};
const reject=reason=>({status:"rejected",reason,signable:false});
const profiles=["B-B","B-T","B-LT","B-LTA"];
// All arguments must come from the trusted server/database or verified worker,
// not a browser. In particular draftDigest is the stored DB digest, not a
// checksum supplied alongside a client layout. Geometry source remains reference-only.
export function reviewPreparation({storedText,draftDigest,geometrySource,trusted,now}={}){
 if(typeof storedText!=="string"||Buffer.byteLength(storedText,"utf8")>131072||!sha(draftDigest)||hash(storedText)!==draftDigest)return reject("draft_integrity");
 let d;
 try{d=JSON.parse(storedText);}catch{return reject("draft_integrity");}
 if(!keys(d,["schema","draft","workspace","matter","document","sourceVersion","documentSha256","revision","layout","signable"])
 ||d.schema!=="palma.sign.durable-draft.v1"||d.signable!==false||!keys(d.layout,["recipients","fields"]))return reject("draft_shape");
 if(!trusted||trusted.documentId!==d.document||trusted.draftDigest!==draftDigest||trusted.revision!==d.revision)return reject("stale_draft");
 if(!geometrySource||geometrySource.signable!==false||geometrySource.geometryInput?.versionId!==d.sourceVersion
 ||geometrySource.geometryInput?.documentSha256!==d.documentSha256||geometrySource.sourceIntegrity?.digests?.["sha-256"]!==d.documentSha256)return reject("geometry_scope");
 // Full manifest equality: the worker and the current ready source must agree.
 // The manifest is server-derived, not a proof supplied by an untrusted caller.
 const normalize=m=>{
  if(!keys(m,["policy","source_bytes","digests"])||m.policy!=="palma.integrity.v1"||!Number.isSafeInteger(m.source_bytes)||m.source_bytes<1||m.source_bytes>25*1024*1024
  ||!keys(m.digests,["sha-256","sha-512","sha3-512"])||!sha(m.digests["sha-256"])||!["sha-512","sha3-512"].every(k=>typeof m.digests[k]==="string"&&/^[a-f0-9]{128}$/.test(m.digests[k])))return null;
  return {policy:m.policy,source_bytes:m.source_bytes,digests:{"sha-256":m.digests["sha-256"],"sha-512":m.digests["sha-512"],"sha3-512":m.digests["sha3-512"]}};
 };
 const manifest=normalize(trusted.sourceIntegrity),workerManifest=normalize(geometrySource.sourceIntegrity);
 if(!manifest||!workerManifest||manifest.digests["sha-256"]!==d.documentSha256||JSON.stringify(manifest)!==JSON.stringify(workerManifest))return reject("source_manifest");
 let g;
 try{g=geometryManifest(geometrySource.geometryInput);}catch{return reject("geometry_invalid");}
 if(g.snapshot.pages.length!==trusted.pageCount)return reject("page_count");
 const proposed=prepareEnvelope({id:d.draft,workspaceId:d.workspace,matterId:d.matter,versionId:d.sourceVersion,documentSha256:d.documentSha256,revision:d.revision,expiresAt:trusted.expiresAt,policyRevision:trusted.policyRevision,recipients:d.layout.recipients,fields:d.layout.fields},trusted,now);
 if(!proposed.ok)return reject(proposed.reason);
 const required=[];
 for(const recipient of proposed.snapshot.recipients){
  const p=trusted.approvedRecipients.filter(r=>r?.id===recipient.id);
  if(p.length!==1||(recipient.profile==="electronic_intent"?p[0].minimumPadesProfile!=="none":!profiles.includes(p[0].minimumPadesProfile)))return reject("minimum_profile");
  required.push({recipientId:recipient.id,minimumPadesProfile:p[0].minimumPadesProfile});
 }
 let placements;
 try{placements=proposed.snapshot.fields.map(f=>({fieldId:f.id,recipientId:f.recipientId,...mapField(g,f)}));}catch{return reject("geometry_invalid");}
 const review={schema:"palma.sign.preparation-review.v1",draftId:d.draft,draftRevision:d.revision,draftDigest,documentId:d.document,
 sourceVersion:d.sourceVersion,documentSha256:d.documentSha256,geometrySha256:g.geometrySha256,
 sourceIntegrity:manifest,candidate:proposed.snapshot,candidateSha256:proposed.snapshotSha256,requiredProfiles:required,placements,signable:false};
 return freeze({status:"reviewed_reference",review,reviewSha256:hash(JSON.stringify(review)),signable:false});
}
