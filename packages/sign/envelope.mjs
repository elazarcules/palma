// Server-side reference only: no signing, durable storage, delivery or auth verification.
import {createHash} from 'node:crypto';
const id = v => typeof v === 'string' && /^[A-Za-z0-9_:.@-]{1,128}$/.test(v);
const sha = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
const int = (v,min,max) => Number.isSafeInteger(v) && v>=min && v<=max;
const keys = (o,fields) => o && typeof o==='object' && !Array.isArray(o) && Object.keys(o).length===fields.length && fields.every(k=>Object.hasOwn(o,k));
const profiles = new Set(['electronic_intent','secured_personal','certified_personal']);
const types = new Set(['signature','initials','text','date','checkbox']);
const fail = reason => ({ok:false,reason});
const sortById = (a,b) => a.id<b.id?-1:a.id>b.id?1:0;
const deepFreeze = o => {if(o && typeof o==='object' && !Object.isFrozen(o)){for(const v of Object.values(o))deepFreeze(v);Object.freeze(o)}return o};
const hash = o => createHash('sha256').update(JSON.stringify(o),'utf8').digest('hex');
const overlap = (a,b) => a.page===b.page && a.x<b.x+b.width && b.x<a.x+a.width && a.y<b.y+b.height && b.y<a.y+a.height;
// Coordinates are integer millionths of the canonical rendered page, not CSS pixels.
// Only ordinary authenticated internal signers in this reference; guest onboarding separate.
export function prepareEnvelope(draft, trusted, now){
  if(!keys(draft,['id','workspaceId','matterId','versionId','documentSha256','revision','expiresAt','policyRevision','recipients','fields']) ||
    ![draft.id,draft.workspaceId,draft.matterId,draft.versionId,draft.policyRevision].every(id) || !sha(draft.documentSha256) ||
    !int(now,0,Number.MAX_SAFE_INTEGER) || !int(draft.revision,1,Number.MAX_SAFE_INTEGER-1) ||
    !int(draft.expiresAt,now+1,Number.MAX_SAFE_INTEGER))return fail('invalid_draft');
  if(!trusted || trusted.authenticated!==true || trusted.authorized!==true || trusted.sessionRevoked!==false || !id(trusted.actorId) ||
    !int(trusted.sessionExpiresAt,now+1,Number.MAX_SAFE_INTEGER) || trusted.workspaceId!==draft.workspaceId || trusted.matterId!==draft.matterId ||
    trusted.envelopeId!==draft.id || trusted.envelopeState!=='draft' || trusted.revision!==draft.revision)return fail('access_or_revision');
  if(trusted.readyVersion!==true || trusted.versionId!==draft.versionId || trusted.documentSha256!==draft.documentSha256 ||
    !int(trusted.pageCount,1,10000))return fail('source_not_ready');
  if(trusted.legalPolicyApproved!==true || trusted.policyRevision!==draft.policyRevision || !Array.isArray(trusted.approvedRecipients))return fail('legal_policy');
  if(!Array.isArray(draft.recipients) || !int(draft.recipients.length,1,50) || !Array.isArray(draft.fields) || !int(draft.fields.length,1,500))return fail('limits');
  const recipients=[], ids=new Set(), principals=new Set(), stages=new Set();
  for(const r of draft.recipients){
    if(!keys(r,['id','principalId','stage','profile']) || !id(r.id) || !id(r.principalId) || ids.has(r.id) || principals.has(r.principalId) || !int(r.stage,1,50) || !profiles.has(r.profile))return fail('invalid_recipient');
    const matches=trusted.approvedRecipients.filter(p=>p && p.id===r.id);
    if(matches.length!==1 || matches[0].principalId!==r.principalId || matches[0].profile!==r.profile)return fail('recipient_policy');
    ids.add(r.id);principals.add(r.principalId);stages.add(r.stage);
    recipients.push({id:r.id,principalId:r.principalId,stage:r.stage,profile:r.profile});
  }
  for(let i=1;i<=stages.size;i++)if(!stages.has(i))return fail('noncontiguous_stages');
  const fields=[],fieldIds=new Set(),signatureRecipients=new Set();
  for(const f of draft.fields){
    if(!keys(f,['id','recipientId','page','x','y','width','height','type','required']) || !id(f.id) || fieldIds.has(f.id) || !ids.has(f.recipientId) || !int(f.page,1,trusted.pageCount) ||
      !int(f.x,0,999999) || !int(f.y,0,999999) || !int(f.width,1,1000000) || !int(f.height,1,1000000) || f.x+f.width>1000000 || f.y+f.height>1000000 || !types.has(f.type) || typeof f.required!=='boolean')return fail('invalid_field');
    const field={id:f.id,recipientId:f.recipientId,page:f.page,x:f.x,y:f.y,width:f.width,height:f.height,type:f.type,required:f.required};
    if(fields.some(other=>overlap(field,other)))return fail('field_overlap');
    if(field.type==='signature' && field.required)signatureRecipients.add(field.recipientId);
    fieldIds.add(f.id);fields.push(field);
  }
  if(recipients.some(r=>!signatureRecipients.has(r.id)))return fail('missing_signature_field');
  const snapshot={schema:'palma.sign.envelope.v1',id:draft.id,workspaceId:draft.workspaceId,matterId:draft.matterId,versionId:draft.versionId,documentSha256:draft.documentSha256,sourcePageCount:trusted.pageCount,policyRevision:draft.policyRevision,revision:draft.revision+1,expiresAt:draft.expiresAt,preparedBy:trusted.actorId,preparedAt:now,recipients:recipients.sort((a,b)=>a.stage-b.stage||sortById(a,b)),fields:fields.sort(sortById)};
  return deepFreeze({ok:true,snapshot,snapshotSha256:hash(snapshot)});
}
// Readiness projection from a server-verified ledger. NOT permission to sign or mutate.
// No provider writes: parallel recipients may be invited together, PDF writes are serial.
export function eligibleRecipients(prepared, trusted, now){
  const s=prepared?.snapshot;
  if(!s || prepared.ok!==true || !sha(prepared.snapshotSha256) || hash(s)!==prepared.snapshotSha256 || !int(now,0,Number.MAX_SAFE_INTEGER))return fail('snapshot');
  if(!trusted || trusted.authorized!==true || trusted.workspaceId!==s.workspaceId || trusted.matterId!==s.matterId || trusted.envelopeId!==s.id || trusted.snapshotSha256!==prepared.snapshotSha256 || trusted.state!=='awaiting_signature')return fail('access_or_state');
  if(s.expiresAt<=now)return fail('expired');
  if(!Array.isArray(trusted.verifiedCompletedRecipientIds))return fail('ledger');
  const complete=new Set(trusted.verifiedCompletedRecipientIds);
  if(complete.size!==trusted.verifiedCompletedRecipientIds.length || [...complete].some(r=>!s.recipients.some(x=>x.id===r)))return fail('ledger');
  const pending=s.recipients.filter(r=>!complete.has(r.id));
  if(!pending.length)return {ok:true,eligibleIds:[],allRecipientsVerified:true};
  const stage=Math.min(...pending.map(r=>r.stage));
  if(s.recipients.some(r=>r.stage>stage && complete.has(r.id)))return fail('ledger_order');
  return {ok:true,eligibleIds:pending.filter(r=>r.stage===stage).map(r=>r.id),allRecipientsVerified:false};
}
