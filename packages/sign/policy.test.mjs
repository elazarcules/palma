import test from 'node:test';
import assert from 'node:assert/strict';
import {binding,evaluateSign,completionStatus} from './policy.mjs';
import {binding as trustBinding} from '../trust/policy.mjs';
import {createHash} from 'node:crypto';
const now=100000;
const t={workspaceId:'w',matterId:'m',envelopeId:'e',recipientId:'r',versionId:'v',documentSha256:'a'.repeat(64),snapshotSha256:'f'.repeat(64),intentSha256:'b'.repeat(64),profile:'electronic_intent',policyRevision:'p1',minimumPadesProfile:'none'};
const s={actorId:'a',recipientPrincipalId:'a',sessionId:'s',authenticated:true,authorized:true,sessionRevoked:false,sessionExpiresAt:now+5000,workspaceId:'w',matterId:'m',envelopeId:'e',recipientId:'r',intentSha256:t.intentSha256,snapshotSha256:t.snapshotSha256,minimumPadesProfile:t.minimumPadesProfile,readyVersion:true,versionId:'v',documentSha256:t.documentSha256,envelopeState:'awaiting_signature',recipientState:'ready',envelopeExpiresAt:now+5000,legalPolicyApproved:true,policyRevision:'p1',allowedProfile:t.profile};
const run=(target=t,trusted=s)=>evaluateSign({target,trusted,now});
const withProof=(target=t,trusted=s,assurance='user_verified')=>({...trusted,verifiedProof:{id:'proof',binding:run(target,trusted).binding,verifiedAt:now-1000,expiresAt:now+1000,consumed:false,assurance}});
test('malformed and extra target fields fail closed',()=>{for(const x of [null,{...t,documentSha256:'wrong'},{...t,extra:true},{...t,profile:'unknown'}])assert.equal(binding(x),null)});
test('explicit authorization required',()=>assert.equal(run(t,{...s,authorized:false}).decision,'deny'));
test('expired and revoked sessions denied',()=>{for(const p of [{sessionExpiresAt:now},{sessionRevoked:true}])assert.equal(run(t,{...s,...p}).decision,'deny')});
test('cross workspace and recipient denied',()=>{for(const p of [{workspaceId:'other'},{recipientId:'other'}])assert.equal(run(t,{...s,...p}).decision,'deny')});
test('version hash mismatch or unready version denied',()=>{for(const p of [{versionId:'other'},{documentSha256:'c'.repeat(64)},{readyVersion:false}])assert.equal(run(t,{...s,...p}).decision,'deny')});
test('cancelled expired and out-of-order ceremony denied',()=>{for(const p of [{envelopeState:'cancelled'},{recipientState:'waiting'},{envelopeExpiresAt:now}])assert.equal(run(t,{...s,...p}).decision,'deny')});
test('unknown legal policy cannot downgrade',()=>{for(const p of [{legalPolicyApproved:false},{allowedProfile:'certified_personal'},{policyRevision:'p2'}])assert.equal(run(t,{...s,...p}).decision,'deny')});
test('no proof means step-up; proof is not execution',()=>{assert.equal(run().decision,'step_up');assert.equal(run(t,withProof()).decision,'allow_after_atomic_consume')});
test('reused future stale expired proofs rejected',()=>{const z=withProof();for(const p of [{consumed:true},{verifiedAt:now+1},{verifiedAt:now-60001},{expiresAt:now}])assert.equal(run(t,{...z,verifiedProof:{...z.verifiedProof,...p}}).decision,'step_up')});
test('proof cannot cross document, intent, envelope, matter, session or actor',()=>{const z=withProof();for(const p of [{intentSha256:'c'.repeat(64)},{envelopeId:'other'},{matterId:'other'}]){assert.equal(run({...t,...p},z).decision,'deny');assert.equal(run({...t,...p},{...z,...p}).decision,'step_up')};for(const p of [{sessionId:'other'},{actorId:'other',recipientPrincipalId:'other'}])assert.equal(run(t,{...z,...p}).decision,'step_up');const x={...t,documentSha256:'d'.repeat(64)};assert.equal(run(x,{...z,documentSha256:x.documentSha256}).decision,'step_up')});
const c={...t,profile:'certified_personal',minimumPadesProfile:'B-LT'};const cs={...s,allowedProfile:c.profile,minimumPadesProfile:c.minimumPadesProfile,providerApproved:true,providerId:'ca',credentialId:'cred',credentialOwnerId:'a'};
test('certified profile needs approved provider, own credential and higher assurance',()=>{for(const p of [{providerApproved:false},{credentialOwnerId:'other'}])assert.equal(run(c,{...cs,...p}).decision,'deny');assert.equal(run(c,withProof(c,cs)).decision,'step_up');assert.equal(run(c,withProof(c,cs,'independent_verified')).decision,'allow_after_atomic_consume')});
test('credential substitution invalidates proof',()=>assert.equal(run(c,{...withProof(c,cs,'independent_verified'),credentialId:'other'}).decision,'step_up'));
test('issuer seal requires separate service',()=>assert.equal(run({...t,profile:'issuer_seal',minimumPadesProfile:'B-LT'},{...s,allowedProfile:'issuer_seal',minimumPadesProfile:'B-LT'}).reason,'separate_issuer_service_required'));
const evidence={binding:binding(t),evidenceCommitted:true,evidenceSha256:'d'.repeat(64),authorizedAtCommit:true,demo:false,intentVerified:true,signedArtifactBound:true,artifactSha256:'e'.repeat(64)};
test('evidence only reports intent, never certified signature',()=>assert.equal(completionStatus({target:t,verification:evidence}),'intent_recorded'));
test('demo or uncommitted evidence cannot be reported complete',()=>{for(const p of [{demo:true},{evidenceCommitted:false},{authorizedAtCommit:false},{binding:'other'},{signedArtifactBound:false}])assert.equal(completionStatus({target:t,verification:{...evidence,...p}}),'not_verified')});
test('certified completion needs actual verified attributes',()=>{const v={...evidence,binding:binding(c),cryptographicValid:true,trustPolicyValid:true,signerMatches:true,padesProfileVerified:true,padesProfile:'B-LT',israeliCertificationVerified:true};assert.equal(completionStatus({target:c,verification:v}),'signature_verified');for(const k of ['cryptographicValid','trustPolicyValid','signerMatches','padesProfileVerified','israeliCertificationVerified'])assert.equal(completionStatus({target:c,verification:{...v,[k]:false}}),'not_verified')});

test('exactly the central trust binding is used for intent',()=>{
 const expected=trustBinding('sign.intent.confirm',{ceremony_sha256:createHash('sha256').update(binding(t)).digest('hex')},{actor:s.actorId,sessionId:s.sessionId,workspace:s.workspaceId});
 assert.equal(run().binding,expected);
});
test('recipient principal and snapshot are checked before step-up',()=>{
 assert.equal(run(t,{...s,recipientPrincipalId:'other'}).decision,'deny');
 assert.equal(run(t,{...s,snapshotSha256:'0'.repeat(64)}).decision,'deny');
 const next={...t,snapshotSha256:'0'.repeat(64)};
 assert.equal(run(next,{...withProof(),snapshotSha256:next.snapshotSha256}).decision,'step_up');
});
test('minimum PAdES profile pinned to legal rule and verification',()=>{
 assert.equal(run(c,{...cs,minimumPadesProfile:'B-B'}).decision,'deny');
 const v={...evidence,binding:binding(c),cryptographicValid:true,trustPolicyValid:true,signerMatches:true,padesProfileVerified:true,israeliCertificationVerified:true};
 for(const profile of ['B-B','B-T'])assert.equal(completionStatus({target:c,verification:{...v,padesProfile:profile}}),'not_verified');
 for(const profile of ['B-LT','B-LTA'])assert.equal(completionStatus({target:c,verification:{...v,padesProfile:profile}}),'signature_verified');
});
