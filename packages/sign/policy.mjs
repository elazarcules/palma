// Reference domain policy. Not an authenticator, signature engine or authorization token.
// All trusted inputs must originate inside the server boundary, not a client request.
import {createHash} from 'node:crypto';
import {evaluate as evaluateTrust} from '../trust/policy.mjs';
export const POLICY_VERSION = 'palma.sign.v2';
const id = v => typeof v === 'string' && /^[A-Za-z0-9_:.@-]{1,128}$/.test(v);
const digest = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
const time = v => Number.isSafeInteger(v) && v >= 0;
const profiles = new Set(['electronic_intent','secured_personal','certified_personal','issuer_seal']);
const deny = reason => ({decision:'deny',reason});
const pades = ['B-B','B-T','B-LT','B-LTA'];
const fields = ['workspaceId','matterId','envelopeId','recipientId','versionId','documentSha256','snapshotSha256','intentSha256','profile','policyRevision','minimumPadesProfile'];
const validMinimum = t => t.profile==='electronic_intent' ? t.minimumPadesProfile==='none' : pades.includes(t.minimumPadesProfile);
export function binding(target) {
  if (!target || typeof target !== 'object' || Array.isArray(target) || Object.keys(target).length !== fields.length || fields.some(k=>!Object.hasOwn(target,k))) return null;
  if (!fields.filter(k=>!['documentSha256','snapshotSha256','intentSha256','profile','minimumPadesProfile'].includes(k)).every(k=>id(target[k])) || !digest(target.documentSha256) || !digest(target.intentSha256) || !digest(target.snapshotSha256) || !profiles.has(target.profile) || !validMinimum(target)) return null;
  return JSON.stringify([POLICY_VERSION,...fields.map(k=>[k,target[k]])]);
}
// Returns a plan only; the executor must recheck permissions and consume proof atomically.
export function evaluateSign({target,trusted,now}={}) {
  const bound = binding(target);
  if (!bound || !time(now)) return deny('invalid_target');
  if (!trusted || trusted.authenticated!==true || trusted.authorized!==true || trusted.sessionRevoked!==false || !id(trusted.actorId) || !id(trusted.sessionId) || !time(trusted.sessionExpiresAt) || trusted.sessionExpiresAt<=now || trusted.workspaceId!==target.workspaceId || trusted.recipientId!==target.recipientId || trusted.matterId!==target.matterId || trusted.envelopeId!==target.envelopeId || trusted.recipientPrincipalId!==trusted.actorId) return deny('session_or_access');
  if (trusted.readyVersion!==true || trusted.versionId!==target.versionId || trusted.documentSha256!==target.documentSha256 || trusted.intentSha256!==target.intentSha256 || trusted.snapshotSha256!==target.snapshotSha256 || trusted.envelopeState!=='awaiting_signature' || trusted.recipientState!=='ready' || !time(trusted.envelopeExpiresAt) || trusted.envelopeExpiresAt<=now) return deny('version_or_workflow');
  // The approved document-specific legal rule is resolved by the server. No fallback.
  if (trusted.legalPolicyApproved!==true || trusted.policyRevision!==target.policyRevision || trusted.allowedProfile!==target.profile || trusted.minimumPadesProfile!==target.minimumPadesProfile) return deny('legal_policy');
  if (target.profile==='issuer_seal') return deny('separate_issuer_service_required');
  if (target.profile!=='electronic_intent' && (trusted.providerApproved!==true || !id(trusted.providerId) || !id(trusted.credentialId) || trusted.credentialOwnerId!==trusted.actorId)) return deny('provider_or_credential');
  // Central trust owns freshness, assurance and proof consumption planning.
  // The domain owns canonical document, policy, signer and workflow checks.
  const personal=target.profile!=='electronic_intent';
  const action=personal?'sign.personal.confirm':'sign.intent.confirm';
  const params={ceremony_sha256:createHash('sha256').update(bound,'utf8').digest('hex')};
  if(personal)Object.assign(params,{provider_id:trusted.providerId,credential_id:trusted.credentialId});
  const result=evaluateTrust({action,params,now,trusted:{
    actor:trusted.actorId,sessionId:trusted.sessionId,workspace:trusted.workspaceId,
    authenticated:trusted.authenticated,authorized:trusted.authorized,
    sessionRevoked:trusted.sessionRevoked,sessionExpiresAt:trusted.sessionExpiresAt,
    verifiedProof:trusted.verifiedProof
  }});
  if(result.decision==='allow_after_atomic_consume')return {...result,profile:target.profile};
  return result;
}
// A provider response or HTTP 200 alone cannot close a ceremony. Inputs from
// a dedicated server verifier, not provider webhook or a browser.
export function completionStatus({target,verification}={}) {
  if (!binding(target) || !verification || verification.binding!==binding(target) || verification.evidenceCommitted!==true || !digest(verification.evidenceSha256) || verification.authorizedAtCommit!==true || verification.demo!==false) return 'not_verified';
  if (target.profile==='electronic_intent') return verification.intentVerified===true && verification.signedArtifactBound===true && digest(verification.artifactSha256) ? 'intent_recorded' : 'not_verified';
  if (target.profile==='issuer_seal') return 'not_verified';
  if (verification.cryptographicValid!==true || verification.trustPolicyValid!==true || verification.signerMatches!==true || verification.signedArtifactBound!==true || !digest(verification.artifactSha256) || verification.padesProfileVerified!==true || !pades.includes(verification.padesProfile) || pades.indexOf(verification.padesProfile)<pades.indexOf(target.minimumPadesProfile)) return 'not_verified';
  if (target.profile==='certified_personal' && verification.israeliCertificationVerified!==true) return 'not_verified';
  return 'signature_verified';
}
