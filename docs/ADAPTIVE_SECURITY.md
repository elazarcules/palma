# Palma 3.2b.2 — adaptive security and visual privacy

## Status and boundaries
Reference policy and projection functions only. No real WebAuthn verifier, step-up RPC middleware, UI, native OS integration, or production enforcement. Existing direct database reads and RPCs are unchanged. Do not claim the rules below protect the current database or use real client data. The trusted inputs in policy.mjs are not request-body parameters. A malicious caller can fabricate these objects if the integration exposes them. Keep this module server-side when used for enforcement.

## Threat model
Observed device PIN, recorded gestures, external camera, stolen unlocked device, lock-screen notifications, task switcher snapshots, screen sharing, recovery takeover, coerced access, and compromised endpoint. Passkeys remove reusable service passwords but device PIN fallback remains a threat. WebAuthn UV does not reveal whether a biometric or PIN was used. Physical camera capture and already viewed content cannot reliably be prevented.

## Identity and step-up
L0 routine authorized actions: existing valid session. L1 deliberate confidential reveal; L2 download and external share: fresh user-verified assertion, proposed maximum 120 seconds. L3 export, bank details, permission changes, recovery and device enrollment: independent registered authenticator, proposed 60 seconds. These durations are design hypotheses, not measured UX. An independent factor is not simply a second prompt on the stolen device. Accessible alternatives: registered security key or separately controlled device. Do not force camera or biometric use.

Integration contract: use vetted WebAuthn library, server-generated random expiring single-use challenge, correct RP ID/origin, credential ownership, user verification required, server-side signature and challenge verification, session/credential revocation and rate limits. AAL and UV are not biometric attestation. Bind challenge to normalized immutable action details, actor, session and workspace; canonicalize IDs/scope/expiry server-side. Proof consumption, permission recheck and mutation must be atomic; prevent replay/races. Proof results must never be trusted from the browser. Sensitive changes behind existing RPCs require a real enforcement migration and negative tests on direct PostgREST calls. Until then, no production use. AI invokes identical policy; it cannot approve its own action.

Identity recovery: prior trusted authenticator or reviewed recovery process; notify existing trusted devices without sensitive data, revoke sessions when appropriate, delay high-risk recovery changes, no SMS-only high-risk recovery. Do not prevent legitimate accessible recovery. Device keys, hardware protection and attestation depend on platform and provider; evaluate native biometric-only crypto where supported, not generic boolean biometric result.

## Visual privacy
Normal: authorized content as needed. Public: minimal generic list and explicit reveal only through policy; no names, case titles, amounts, document contents or search snippets. Protected: generic content or locked placeholder. Notifications and recents generic by default. Screen share projection redacted even in normal mode; separate approved share view for chosen content. Projections are allowlists; no CSS-only hiding of sensitive values already delivered. Apply at query/DTO boundary to search, export previews, logs, notifications, offline stores and AI context. The reference projection's id is assumed opaque; do not supply case number or personally identifying text. It does not query or redact existing API responses. Classification and reveal decisions originate from server policy; UI cannot lower classification. Never put raw content in recents or notifications.

Native: Android FLAG_SECURE on classified views, protected recent task snapshots, Keystore crypto-bound biometric prompt where supported. iOS scene background cover, capture-state response, Keychain/Secure Enclave controls; no universal screenshot prevention claim. Web/PWA cannot reliably detect or prevent OS-level recording or external cameras. Do not use DRM hacks. Provide approved document export separately. Manual quick privacy toggle, keyboard shortcut, accessible labels; no gaze or continuous camera/microphone by default.

## Implementation gates
1. Identity provider and real passkey integration with threat-modeled recovery and session revocation.
2. Server-only challenge/proof lifecycle, actual DB/RPC enforcement and concurrency tests; avoid privileged bypass.
3. Server-projected minimal APIs, per-field classification and native/desktop surfaces.
4. Test screen recording/recents/lock notifications on actual devices; test stolen device with known PIN, alternate factor, replay, direct RPC, session switching and lost authenticators.
5. Test with lawyers and assistive technologies. Proposed targets: routine no extra prompt >=95%, median local step-up <=2 sec where supported, no confidential notification/snapshot leaks in tested cases. No current results or certification.
6. Independent review before pilot. No mandatory behavioral tracking; optional on-device detection requires separate privacy and accessibility assessment.

Sources for implementation verification: https://www.w3.org/TR/webauthn-3/ ; https://pages.nist.gov/800-63-4/sp800-63b.html ; https://developer.android.com/security/fraud-prevention/activities ; https://developer.apple.com/documentation/uikit/uiscreen/iscaptured .
