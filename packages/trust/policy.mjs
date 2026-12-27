// Reference policy only. Inputs named trusted MUST be constructed by a server
// after real authorization and authenticator verification. Never deserialize them
// from a client request. No existing RPC is protected by this module yet.
export const POLICY_VERSION = "palma.trust.v1";
const rule = (level, fields, assurance = null, maxAge = 0) =>
  Object.freeze({level, fields: Object.freeze(fields), assurance, maxAge});
const rules = Object.freeze({
  "task.list": rule("L0", []),
  "workspace.switch": rule("L0", ["target_workspace"]),
  "matter.open": rule("L0", ["matter_id"]),
  "document.reveal": rule("L1", ["version_id"], "user_verified", 120000),
  "document.download": rule("L2", ["version_id"], "user_verified", 120000),
  "share.confirm": rule("L2", ["version_id","recipient","scope","expires_at"], "user_verified", 120000),
  "sign.intent.confirm": rule("L2", ["ceremony_sha256"], "user_verified", 60000),
  "sign.personal.confirm": rule("L3", ["ceremony_sha256","provider_id","credential_id"], "independent_verified", 60000),
  "finance.bank_change": rule("L3", ["change_id"], "independent_verified", 60000),
  "workspace.export": rule("L3", ["export_id"], "independent_verified", 60000),
  "identity.add_device": rule("L3", ["enrollment_id"], "independent_verified", 60000),
  "identity.recovery_change": rule("L3", ["change_id"], "independent_verified", 60000),
  "permissions.change": rule("L3", ["change_id"], "independent_verified", 60000)
});
const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
const validId = x => typeof x === "string" && x.length > 0 && x.length <= 256;
const finite = x => Number.isSafeInteger(x) && x >= 0;
const deny = reason => ({decision:"deny",reason});
export function binding(action, params, trusted) {
  if (!own(rules,action) || !params || typeof params !== "object" || Array.isArray(params)) return null;
  const {fields} = rules[action];
  if (Object.keys(params).length !== fields.length ||
      fields.some(k=>!own(params,k)||!validId(params[k]))) return null;
  if (!trusted || ![trusted.actor, trusted.sessionId, trusted.workspace].every(validId)) return null;
  // Exact strings in fixed field order. Real adapter must resolve canonical
  // resource/version and recipient IDs, scope and expiry BEFORE verification.
  return JSON.stringify([POLICY_VERSION,trusted.actor,trusted.sessionId,trusted.workspace,
    action,fields.map(k=>[k,params[k]])]);
}
export function evaluate({action,params,trusted,now}) {
  if (!own(rules,action)) return deny("unknown_action");
  if (!trusted || trusted.authenticated !== true || trusted.authorized !== true ||
      trusted.sessionRevoked !== false || !finite(now) || !finite(trusted.sessionExpiresAt) ||
      trusted.sessionExpiresAt <= now) return deny("session_or_access");
  const target = binding(action,params,trusted);
  if (!target) return deny("invalid_binding");
  const r = rules[action];
  if (r.level === "L0") return {decision:"allow",level:r.level};
  const p = trusted.verifiedProof;
  // A proof is a server verifier result, NOT a WebAuthn assertion or a credential.
  // Actual verification, challenge storage and atomic consumption are external gates.
  const fresh = p && validId(p.id) && p.binding === target &&
    p.consumed === false && finite(p.verifiedAt) && p.verifiedAt <= now &&
    now-p.verifiedAt <= r.maxAge && finite(p.expiresAt) && p.expiresAt > now;
  const assurance = p && (p.assurance === r.assurance ||
    (r.assurance === "user_verified" && p.assurance === "independent_verified"));
  if (!fresh || !assurance) return {decision:"step_up",level:r.level,assurance:r.assurance,binding:target};
  // Not an authorization token: executor must atomically consume proof, recheck
  // permissions and binding, and perform the mutation in its trusted boundary.
  return {decision:"allow_after_atomic_consume",level:r.level,proofId:p.id,binding:target};
}
const modes = new Set(["normal","public","protected"]);
const surfaces = new Set(["workspace","notification","recents","screen_share"]);
const states = new Set(["open","completed","pending"]);
export function projectResource(row, {mode,surface,authorized,classification,explicitReveal=false,locked=false}={}) {
  if (authorized !== true || !row || !validId(row.id)) return null;
  // A locked surface never carries identifiers or user-supplied text.
  if (locked !== false || !modes.has(mode) || !surfaces.has(surface) ||
      !["ordinary","confidential","restricted"].includes(classification) ||
      surface === "recents" || surface === "notification") {
    return {label:"Palma",redacted:true};
  }
  const safe = {id:row.id,label:"פריט עבודה",state:states.has(row.status)?row.status:"pending",redacted:true};
  if (mode !== "normal" || surface !== "workspace" || classification === "restricted" ||
      (classification === "confidential" && explicitReveal !== true)) return safe;
  // Explicit allowlist; never spread raw database rows. Reveal must be decided
  // by a server using evaluate, not a boolean supplied by the browser.
  return {...safe,label:typeof row.title==="string"?row.title:"פריט עבודה",redacted:false};
}
