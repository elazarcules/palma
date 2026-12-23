# Project integration and verification

Baseline reviewed: 2026-12-20, `0c8307352d9c58db6a88780ae118c3baf9be8a90`. This is a documentation snapshot, not a new application release or certification.

## Current implementation planning overlay (2026-12-23)
[Integrated implementation roadmap](INTEGRATED_IMPLEMENTATION_ROADMAP.md) adopts the reviewed engineering priorities and stage gates without retiring existing capability tracks. Read it alongside this evidence map and existing security/release constraints. Individual private requirements and pending owner decisions require reconciliation; no production or runtime status changes are implied.

## Separate the tracks
- Product requirements: versioned planning, with stable capability and acceptance IDs.
- Static demo: synthetic, browser-memory-only preview; no production accounts or data.
- Connected MVP 4.0a: disposable local Supabase and synthetic accounts only.
- Intended entry point: hi.palma.co.il; activation is not implied by a code change.
- Production: not approved. Never enter real legal data into the previews.

## Evidence map (public repository only)
| Area | Implementation evidence | Test evidence | Scope |
|---|---|---|---|
| Local workspace/matter/task flow | apps/connected/app.mjs, apps/connected/server.mjs | tests/connected-http.mjs | Local Auth/HTTP smoke |
| Access control | supabase/migrations/20261219000100_palma_core.sql | tests/rls.sql | SQL fixtures and local HTTP; not full production coverage |
| Document processing | workers/documents/, docs/SECURE_DOCUMENT_PIPELINE.md | tests/documents.sql, tests/pipeline.sql, workers/documents/test_compare.py | Reference and fixture-tested components; not complete connected file flow |
| Identity and recovery | packages/identity/, docs/SECURE_RECOVERY.md | tests/stepup.sql, tests/credential_lifecycle.sql, tests/recovery.sql | Reference and SQL boundaries |
| OmniSurface | packages/omnisurface/registry.mjs, engine.mjs, context.mjs | engine.test.mjs, context.test.mjs, tests/omnisurface.sql | 15 discovery entries, scoped execution; not all planned capabilities |
| Static UI | apps/demo/ | apps/demo/browser.test.mjs, model.test.mjs | Synthetic browser smoke |
| Connected UI | apps/connected/ | tests/connected-http.mjs | HTTP smoke, not browser E2E |

## Status and contribution rules
For each proposed change, record requirement IDs, code/UX scope, test paths and exact commit evidence. Distinguish planned, synthetic demo, reference component, connected local, and production-approved. A green component test does not close a cross-system acceptance criterion. Keep unknown evidence explicit. Update the private requirements register before changing the approved baseline; do not publish commercial plans, confidential data, credentials, or private security assessments to this public repository.

Before production, follow the independent release gates in the security and connected MVP documentation. A change to a hostname, UI, or package version does not waive them. Keep the demo and connected environment separate.

See [connected MVP](CONNECTED_MVP.md), [application shell](APPLICATION_SHELL.md), [domain rollout](DOMAIN_ROLLOUT.md), [security](SECURITY.md).

## Approved experience / recovery track (2026-12-20)
[Experience 4.2–4.5](EXPERIENCE_4_2.md) defines stable requirement IDs, interaction rules, safety boundaries and staged release acceptance. 4.2 source: packages/design-system/{flow.css,flow.mjs,sense.mjs,rewind.mjs}, apps/demo/, apps/connected/app.mjs (local loader only). Verification: packages/design-system/experience.test.mjs, apps/demo/browser.test.mjs and CI. Production PWA, durable Grace, server-authorized undo, native haptic adapters and multi-user history are not closed by this slice. Private requirements register must be reconciled separately if not accessible; no confidential requirements published.

## Proposed native interchange track (2026-12-21)
[Palma Connect architecture](PALMA_CONNECT.md) proposes shared capture/export/handoff contracts, native OS adapters, Temporal ICS intake, OAuth/MCP integrations and staged verification. Planning only; no runtime or release status changes. Reconcile PC requirements with the private register before approval.

## Proposed personal-first collaboration track (2026-12-21)
[Welcome, People & Messages](WELCOME_PEOPLE_MESSAGES.md) proposes verified low-friction signup, profiles, consensual connections, scoped DM, guarded canonical legal-object references and expressive messaging. Architecture only; no runtime or release status changes. Reconcile WPM IDs with private register before approval.

## Proposed worktime and billing track (2026-12-22)
[Palma Time](PALMA_TIME_WORK_AND_BILLING.md) defines PT-01–20: distinct attendance, professional activity and billing ledgers; shared clock, reviewable capture, quiet reminders, rate versions and approval; standalone companion with the same canonical timer and identity. Integrate with Calendar Core without modifying binding deadlines. Research and staged acceptance plan only; private register reconciliation required.

## CX-12 conformance review (2026-12-22)
[Attention & shell conformance](ATTENTION_SHELL_CONFORMANCE.md) records public-plan contradictions, scope boundaries, UX and test evidence for mobile settings, attention, DM and intake. Full private register and native/connected conformance remain open.

## Proposed Matter Blueprint / Fields / Refresh tracks (2026-12-22)
[Matter Blueprint](MATTER_BLUEPRINT.md), [Palma Fields](ADVANCED_FIELDS.md), [Refresh Engine](REFRESH_ENGINE.md) document scoped configurable intake, component registry, and non-destructive refresh. Architecture proposal only; public register reconciled by links, private register and runtime pending. Avoid overlapping PT-B, DX-03a and current Pull PR #78; independent CI and approvals required.


## Proposed finance architecture (2026-12-22)
[Palma Finance](PALMA_FINANCE.md) defines PF-01–18: critical adoption review of Commit, Digital Office and SUMIT, canonical legal economics, office finance orchestration, provider-first statutory accounting, expense intake, receivables, accountant handoff and isolated trust controls. Reuses Time, identity, matter, Connect and audit; no runtime or provider activation. Reconcile private requirements before approval.

## Palma Fluid / Experience 5.0 (2026-12-23)
[Palma Fluid](PALMA_FLUID.md) records the approved cross-system design direction and staged implementation gates. The repository [design-engineering skill](../.agents/skills/palma-fluid/SKILL.md) governs design research, implementation and rendered review. Skill/documentation only; no new UI or release status implied. Preserve domain/security gates and reconcile the private register separately.
