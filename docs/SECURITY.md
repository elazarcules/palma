# Security gate 3.1

Development code only, not production approved.

- One confirmed identity; personal workspace is created on demand. Workspace membership is not matter access. Even owners need matter participation. Explicit matter/resource denial overrides grants.
- Object grants expose only resource metadata, not parent matter/workspace records or sibling objects. Invitation token is random, stored hashed, expires within 48 hours, bound to a confirmed email, and consumed under lock. No delivery service; no URL tokens.
- Direct writes revoked; RPCs use schema-qualified security-definer functions with empty search_path. Do not expose palma_private through PostgREST. Audit/outbox written in the same transaction. No browser/service-role secrets.
- Resource metadata currently includes workspace/matter UUIDs; no parent titles or content. Decide whether guest DTOs should hide these IDs before production. No file bytes or signed URLs are exposed.
- Membership/participant/deny administration is not yet implemented as an end-user API. Test fixtures use the database owner. Active accepted grants are independent until revoked/expired or denied; define departure and grantor-offboarding policy before pilot. Concurrent revocation/operation linearization needs additional tests; no guarantee for already authorized in-flight work.
- Task completion is idempotent as a state transition, not a general command receipt protocol. Audit/outbox are not externally immutable or dispatched.
- Next gates: real Auth signup/session/MFA tests, per-object storage/version policy, membership lifecycle, invite delivery/rate limiting, grant invalidation, concurrency, PostgREST tests, backup/restore, accessibility, independent security review.
- CI must execute SQL assertions against a clean local Supabase database. Passing static checks is not sufficient. The initial authoring environment lacked PostgreSQL/Docker; no claim of a successful database test run.

## Recovery and progressive web constraints (approved 4.2)
See [Experience 4.2–4.5](EXPERIENCE_4_2.md), REW-01/02, GRACE-02, HIST-01, PWA-01/02. Undo must not restore revoked grants or overwrite colleagues' revisions. Delayed business mutations require atomic server cancellation/claim, fresh authorization, idempotency, expected revision and audit; unknown result must be reconciled. No service-worker runtime cache of legal records, credentials, AI or document previews; public static allowlist only and separate production origin. No stale frames during lock/workspace transitions. No real business operation has been enabled for undo or delay by the synthetic 4.2 demo.

## 4.3.2a task-only recovery reference
New compensation is restricted to assigned current matter participants, with existing actor/session checks, resource authorization, row locking, operation-ID serialization and expected revisions. Private journal has RLS enabled and no direct client grants. Undo/redo creates a separate audit and outbox event; no deletion of original evidence. A conflict leaves state unchanged; committed receipt replay is authorized and not a promise of current status. Concurrent revocation/transaction ordering, multi-user races and operational recovery must be independently validated before production. No new guest privilege or arbitrary inverse operations.

## Approved Optical Materials 2.0 and Privacy Mosaic
See [Optical Materials 2.0](OPTICAL_MATERIALS_2_0.md) for approved selective opaque recipes, optical budget, experimental gates and CX-06. Privacy replaces content with synthetic fixed geometry; lock remains separate. Never blur or capture original protected content. Synthetic preview only; real authentication and server security gates unchanged.
