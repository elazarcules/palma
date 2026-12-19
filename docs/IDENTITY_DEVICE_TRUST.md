# Identity & Device Trust 3.2b.3

Development increment: actual WebAuthn assertion verifier adapter and first database step-up boundary for metadata-only object sharing. No deployed login, registration, recovery, device management, browser integration or proof issuer endpoint. No real records. Existing ordinary resource reads and other RPCs are unchanged; not a system-wide step-up claim.

## Identity verification
Use SimpleWebAuthn 14.2.1 (pinned direct dependency; transitive lockfile and supply-chain review pending). Fixed HTTPS RP origin and RP ID, random challenge, required user verification, enrolled credential ownership, one-time challenge, expiry, counter CAS. Test ES256 assertions use generated synthetic keys; not actual device enrollment or biometric evidence. The reference challenge store is process-local, not production-ready. Real adapter must verify session/ACL again at completion, use durable atomic challenge consumption and credential storage with revocation, rate limits and audit. Never accept context or credentials from the browser as trusted. Do not equate UV with biometric-only or an independent device. L3 independent authenticator assurance remains unimplemented.

## SQL enforcement
palma_invite_object_verified takes exact workspace/resource/email/action/duration and a single-use proof id. Old unguarded invite RPC execute revoked from client and service role. The trusted verifier alone can call palma_issue_share_proof after a successful bound verification; challenge ID unique, expiry 120 seconds. Proof consumption, permission check and invitation creation are in one transaction. The existing action is metadata-only, not a version download, so binding is resource-level and duration-based. A later version-specific share must bind immutable version and exact expiry. Check current auth.sessions row and not_after; this does not prove full session revocation across all Supabase flows. Race tests and provider behavior must be verified. SQL fixtures deliberately use a synthetic trusted verifier stand-in in rolled-back tests. No production helper is installed. The actual WebAuthn-to-DB bridge is not connected; authenticated users cannot create new shares via the old RPC, and the new path is unavailable until trusted verification is integrated. No fallback.

## Required next gates
- Implement registration with first enrollment bound to a separately verified identity flow; additions need existing independent authenticator or reviewed recovery. No enrollment on a stolen session alone.
- Persist credentials, durable challenge state, session/credential revocation, verified proof issuance, exact action preview and atomic bridge. Bind credential lifecycle to proofs; protect trusted service keys and audit issuance.
- Implement L3 separate device/security key policy and accessible recovery; no camera/microphone monitoring, no biometric-only claim for WebAuthn.
- Actual browser and native device testing (including stolen device with known PIN), direct API negative tests, concurrency, sessions refresh/logout/recovery, lock-screen/screen-share privacy, dependency lock/audit, security review. Retain no sensitive assertion or bearer token in logs.
- Only after these gates enable sharing in an application. No production deployment or certification.

References: https://simplewebauthn.dev/docs/packages/server/ ; https://www.w3.org/TR/webauthn-3/ .
