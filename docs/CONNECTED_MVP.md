# Palma 4.0a — connected local preview

Run only with disposable local Supabase and synthetic accounts. Not a production web server. The static Pages demo remains unchanged and has no backend connection.

1. Install Node 22+, Docker, Supabase CLI.
2. Run supabase start and supabase db reset --local --no-seed (only on a disposable local stack).
3. Use Supabase Studio / local Auth administration to create a confirmed synthetic user. Obtain the local anon key from supabase status -o env. Set PALMA_LOCAL_ANON_KEY in your terminal (never commit it). Do not use service_role for the application.
4. Run node apps/connected/server.mjs. Open http://127.0.0.1:4174. Login with the synthetic account.
5. Login bootstraps the personal workspace. Create a firm, matter, task, or document metadata; search and complete a task. Ready versions can be selected for a comparison request; actual upload, scanner and automatic extraction are not connected. The page displays job status only.

The local gateway binds 127.0.0.1, checks exact Host/Origin for API POSTs, has a fixed route allowlist, bounded input/response, no caching, local login throttle, server-only user JWT in memory, opaque HttpOnly SameSite=Strict session cookie, and 30-minute maximum lifetime. No refresh token retained; login again on expiry. Local HTTP is not production TLS; cookies intentionally lack Secure only for this loopback reference. Auth user endpoint is consulted per request and existing RLS/RPCs enforce business authorization. The integrated recovery migration now requires a live Auth session in business authorization. The gateway still needs explicit end-to-end revocation/recovery tests; in-flight operations and external copies cannot be recalled. Logout invalidates the local cookie/session first and requests local Supabase Auth logout. No production session store, rate-limiting, audit review, HTTPS, signup, MFA, recovery, real file processing, or external share UI. In-flight writes cannot be undone by switching UI context. No client-supplied service identity or arbitrary RPC. All input IDs are untrusted. Search and response views are bounded, not complete lists; no pagination yet.

CI creates disposable confirmed accounts via local Auth admin API (fixture only), then tests the running local gateway over HTTP with user sessions. It covers real authentication, workspace creation, matter/task creation, RLS isolation, search, denied comparison, idempotent completion, Origin checks and logout. It is not a browser end-to-end test for this connected screen, a security audit or a production readiness claim. Never use this with real client data.
## Public domain boundary
The planned application origin is https://hi.palma.co.il. The connected server remains loopback-only. Do not change its Host/Origin checks or expose it on the internet to activate the static demo. Production Auth, cookies, WebAuthn RP configuration and hosting must be reviewed separately; see DOMAIN_ROLLOUT.md.

## 4.2 experience slice
See [Experience 4.2–4.5](EXPERIENCE_4_2.md). Workspace load adds a delayed, structural local skeleton, abort of prior reads, generation guard and retry UI. No protected response caching or background mutation replay. Undo/Redo and Grace are synthetic-demo only until server-authorized compensation, durable queue and transaction/RLS tests pass. No production or physical-device approval.

## 4.3.1 Cascade
Primary core (matters/resources) and secondary ready-version metadata load concurrently; secondary is not displayed until primary workspace validation succeeds. Once primary succeeds, work becomes available independently of versions. Secondary failure has a local retry, preserving primary DOM, inputs and focus. Read scopes coalesce in-flight requests only, abort on workspace/session change, discard late responses and retain no payload cache. Search cancels stale requests. Existing combined endpoint remains; no auth, RLS, storage or mutation changes. See [4.3 implementation plan](EXPERIENCE_4_3.md) for outstanding gates.
