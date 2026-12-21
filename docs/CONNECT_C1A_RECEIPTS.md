# Palma Connect C1a.1 — explicit-destination capture receipts

Local synthetic implementation slice. Requirement references: PC-08–19, PC-AC01/02 (partial), PR-UX01/04 (partial). No native or public Pages change.

Existing document authorization, version reservation, immutable Storage and scanner pipeline remain the only byte path. One actor/workspace/request UUID creates one reservation and receipt atomically. Same request, destination, MIME and byte count returns the same version; changed metadata rejected. This is reservation idempotency, not byte-content deduplication: same-size different content cannot be distinguished before upload. The native client must retain the exact staged file; full input manifest binding and local queue are later requirements. No new bytes are accepted after the reservation expiry; a new explicit operation is required, not automatic replay.

Local authenticated POST endpoints:
- /api/prepare-capture {workspace,document,request,mime,bytes}
- /api/get-capture {workspace,request}
- /api/list-captures {workspace} (last 50 currently authorized receipts, not complete audit history)
- /api/finish-capture {workspace,request}
- use existing /api/upload-version raw transport with the returned version ID and existing headers. No service key, no new bucket, no new file privileges.

Receipt status derived from database state: awaiting_upload (reserved, including unknown upload outcome until finalize), expired, received_processing, ready_for_review (ready AND extraction exists), needs_attention (rejected/failed job). No automatic scanner attestation. If a raw upload acknowledgement is lost, attempt finish on same receipt while valid; if no object/metadata mismatch, inspect or retry same reservation, never reserve blindly. Repeat finish after quarantine/ready/rejection/expiry returns actual receipt, not a second scan job. Do not interpret awaiting_upload as proof that no bytes exist. No external delivery claim.

Only receipt owner with current can_share for target document sees a receipt. This is deliberately narrower than read access; no guest/other staff receipt history. Existing recovery actor predicate used; no direct client writes. No names or source URLs in receipts or new audit events. No content-hash dedupe across cases. No new ACL for unfiled content, no cancellation/expiry cleanup, no cross-device retrieval of local-only files, no native integration, no generic export or external share. Need distinct uploader-private inbox with reviewed filing and compatible storage lifecycle before default Quick Capture can be enabled. Do not use a fake shared matter as inbox. Existing legacy endpoints remain compatible, so this is not a universal enforcement point for all uploads.

Tests: tests/capture-receipts.sql fixture assertions and extended tests/connected-http.mjs actual local Auth/Storage HTTP. Existing scanner and extraction tests remain component-level; no full physical-device flow. No real legal data. Merge only after CI.
