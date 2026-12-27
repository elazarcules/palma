// Reference domain policy. Not an authenticator, signature engine or authorization token.
// All trusted inputs must originate inside the server boundary, not a client request.
export const POLICY_VERSION = 'palma.sign.v1';
const id = v => typeof v === 'string' && /^[A-Za-z0-9_:.@-]{1,128}$/.test(v);
const digest = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
const time = v => Number.isSafeInteger(v) && v >= 0;
const profiles = new Set(['electronic_intent','secured_personal','certified_personal','issuer_seal']);
const deny = reason => ({decision:'deny',reason});
const fields = ['workspaceId','matterId','envelopeId','recipientId','versionId','documentSha256','intentSha256','profile','policyRevision'];
export function binding(target) {
  if (!target || typeof target !== 'object' || Array.isArray(target) || Object.keys(target).length !== fields.length || fields.some(k=>!Object.hasOwn(target,k))) return null;
  if (!fields.filter(k=>!['documentSha256','intentSha256','profile'].includes(k)).every(k=>id(target[k])) || !digest(target.documentSha256) || !digest(target.intentSha256) || !profiles.has(target.profile)) return null;
  return JSON.stringify([POLICY_VERSION,...fields.map(k=>[k,target[k]])]);
}
// Returns a plan only; the executor must recheck permissions and consume proof atomically.
export function evaluateSign({target,trusted,now}={}) {
  const bound = binding(target);
  if (!bound || !time(now)) return deny('invalid_target');
  if (!trusted || trusted.authenticated!==true || trusted.authorized!==true || trusted.sessionRevoked!==false || !id(trusted.actorId) || !id(trusted.sessionId) || !time(trusted.sessionExpiresAt) || trusted.sessionExpiresAt<=now || trusted.workspaceId!==target.workspaceId || trusted.recipientId!==target.recipientId || trusted.matterId!==target.matterId || trusted.envelopeId!==target.envelopeId) return deny('session_or_access');
  if (trusted.readyVersion!==true || trusted.versionId!==target.versionId || trusted.documentSha256!==target.documentSha256 || trusted.intentSha256!==target.intentSha256 || trusted.envelopeState!=='awaiting_signature' || trusted.recipientState!=='ready' || !time(trusted.envelopeExpiresAt) || trusted.envelopeExpiresAt<=now) return deny('version_or_workflow');
  // The approved document-specific legal rule is resolved by the server. No fallback.
  if (trusted.legalPolicyApproved!==true || trusted.policyRevision!==target.policyRevision || trusted.allowedProfile!==target.profile) return deny('legal_policy');
  if (target.profile==='issuer_seal') return deny('separate_issuer_service_required');
  if (target.profile!=='electronic_intent' && (trusted.providerApproved!==true || !id(trusted.providerId) || !id(trusted.credentialId) || trusted.credentialOwnerId!==trusted.actorId)) return deny('provider_or_credential');
  const actionBinding=JSON.stringify([bound,trusted.actorId,trusted.sessionId,trusted.providerId??null,trusted.credentialId??null]);
  const proof=trusted.verifiedProof;
  const required=target.profile==='electronic_intent'?'user_verified':'independent_verified';
  if (!proof || !id(proof.id) || proof.binding!==actionBinding || proof.consumed!==false || !time(proof.verifiedAt) || proof.verifiedAt>now || now-proof.verifiedAt>60000 || !time(proof.expiresAt) || proof.expiresAt<=now || !(proof.assurance===required || (required==='user_verified' && proof.assurance==='independent_verified'))) return {decision:'step_up',assurance:required,binding:actionBinding};
  return {decision:'allow_after_atomic_consume',binding:actionBinding,proofId:proof.id,profile:target.profile};
}
// A provider response or HTTP 200 alone cannot close a ceremony. Inputs from
// a dedicated server verifier, not provider webhook or a browser.
export function completionStatus({target,verification}={}) {
  if (!binding(target) || !verification || verification.binding!==binding(target) || verification.evidenceCommitted!==true || !digest(verification.evidenceSha256) || verification.authorizedAtCommit!==true || verification.demo!==false) return 'not_verified';
  if (target.profile==='electronic_intent') return verification.intentVerified===true && verification.signedArtifactBound===true && digest(verification.artifactSha256) ? 'intent_recorded' : 'not_verified';
  if (target.profile==='issuer_seal') return 'not_verified';
  if (verification.cryptographicValid!==true || verification.trustPolicyValid!==true || verification.signerMatches!==true || verification.signedArtifactBound!==true || !digest(verification.artifactSha256) || verification.padesProfileVerified!==true || !['B-B','B-T','B-LT','B-LTA'].includes(verification.padesProfile)) return 'not_verified';
  if (target.profile==='certified_personal' && verification.israeliCertificationVerified!==true) return 'not_verified';
  return 'signature_verified';
}
