# Palma 4.3 — Intelligent & Reversible
Baseline: 4.2 merged at 6deb7789345a173e50a32b7f032c1088877fe984. Public Pages remains synthetic-only. Approved requirements: [Experience 4.2–4.5](EXPERIENCE_4_2.md). This is an incremental connected-preview branch, not production readiness.
## 4.3.1 Cascade — first delivery (FLOW-03/04)
- Separate authenticated /api/workspace-core and /api/workspace-versions, retain combined endpoint compatibility.
- Independent parallel reads, primary-first rendering, scoped local skeleton, independent version retry, preserve primary DOM/input/focus on secondary completion.
- Ephemeral read scope, in-flight deduplication, abort/ignore late results, no retained response cache. One scope per workspace load and session. Search requests cancelled on new query or scope boundary.
- Remove duplicate workspace-list request at login. No speculative reads or mutation replay.
- No change to auth, RLS, business commands or protected storage. Reads are separate snapshots and may differ as collaborators act; existing command authorization remains authoritative.
- Tests: cascade.test.mjs (parallelism, partial failure, dedupe, cancellation), connected/cascade.browser.test.mjs (synthetic browser fixtures, not authentication evidence), tests/connected-http.mjs (local Supabase, auth and cross-workspace denial). CI must pass. Real latency, mobile and assistive technology tests still open. Code-only prefetch, broader module splitting, scroll restoration and performance telemetry are later 4.3.1 slices; no claim of measured speedup. Added authorization round trips may offset latency gains.
## 4.3.2 Rewind — server gate (REW-01/02, HIST-01)
Start with task completion/reopen, not generic rollback. Define expected monotonic resource revision, actor/tenant/object, operation ID and inverse linkage; update and audit atomically under current membership and object authority. Duplicate operation ID with mismatched parameters rejected. Undo only own eligible recorded action, conditional on revision and state; conflicts do not overwrite another user's work. Redo is a fresh authorized command, linked to the inverse. Expose scoped history without secrets, distinguish failure from unknown outcome, and test replay/concurrency, RLS, revoked actor and audit. Retain existing endpoint contract until migration/compatibility verified.
## 4.3.3 Grace — durable scheduling gate (GRACE-02)
Default off; task-only first. Persist pending operation in server transaction with actor, scope, expected revision, execute-after and idempotency key. Atomic cancel vs claim, server-clock deadline, explicit execute-now, revalidate authorization and revision at execution. Worker role limited to claims and authorized command; never service-role token in browser. Manual confirmation does not expire into automatic execution. No delayed revocation, signature, filing or payment. No background auto-replay. Recovery of uncertain outcomes, cross-device cancel, and crash/race tests are required before enabling.
## 4.3.4 Physics / 4.3.5 Precision audit
Direct manipulation with keyboard alternative, reduced motion, safe feedback on verified operations. Measure primary readiness, long tasks, LCP/INP/CLS with no legal labels or contents; verify 320px RTL, Obsidian, contrast, focus, native device haptics and sound. PWA (4.4) only after isolated cache, offline and update gates; no real data on Pages.

## Compact shell refinement
[Compact Shell and Contextual Identity](COMPACT_SHELL_4_3.md) records the user-approved 4.3 design refinement (CX-01–04): compact mobile header, recognizable workspace identity, separate lock/privacy semantics with shared settings, live system appearance, transient nonblocking brand reveal and safe protected-mode feedback. Synthetic demo first; connected authentication and hardware checks remain separate.

## Celestial optical detail — approved
Lunar icons add fixed, stylized crater rings exclusively within the illuminated outline. No fill, shadow, texture or crater animation. Nav 20–24px: at most one ring; under 20px none. Display 24–47px: up to two rings; 48px+: up to three, always limited by geometric clearance. New moon has no craters. Shared rhythm.mjs defines the same topography and filters by illuminated region; the home heading uses a 32px display icon and both navs use simplified icons. Crater placement is decorative, not an accurate map of named lunar features. Unit checks verify all phases and sampled containment; physical optical legibility and browser CI remain required.

## Approved Optical Materials 2.0 and Privacy Mosaic
See [Optical Materials 2.0](OPTICAL_MATERIALS_2_0.md) for approved selective opaque recipes, optical budget, experimental gates and CX-06. Privacy replaces content with synthetic fixed geometry; lock remains separate. Never blur or capture original protected content. Synthetic preview only; real authentication and server security gates unchanged.

## Physics / Sense extension — tactile controls and Peek Lens
See [Palma Tactile Controls](TACTILE_CONTROLS_4_3.md) for the requested research proposal, PHYS-04/05: occlusion-safe protected field callout, precision wheels, snap/reorder controls and provider comparisons. Candidate dependencies, thresholds and accessibility/security acceptance remain gated; no purchase or runtime dependency added.
