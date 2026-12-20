# Internal Radar foundation

Status: experimental schema only. Not a production migration. Do not apply to Palma's customer Supabase project.

## Architecture decisions
- Dedicated internal database, identity provider roles and backend. No shared customer records, JWTs, service keys or public client API.
- Organization-first accounts; source provenance and time-bounded observations. Unverified observations must never be presented as facts or used to personalize outreach.
- An approved source and allowed purpose are required before ingestion; build a server-side gate before admitting live data. Approval of a source does not authorize outreach.
- Separate contact authorization from commercial scoring. Explicit, current channel/purpose consent is the conservative MVP gate; suppression wins. No message sending is implemented.
- Before enabling access, implement least-privilege service roles, RLS policies, audit log, retention, deletion and source revocation workflows, and transactional permission rechecking.
- Only synthetic data in this public repository. Keep operational strategy, real market records, credentials and private source agreements outside it.
- No ingestion from confidential third-party customer lists, customer legal matters, or unauthorized sources.

## Next implementation increments
1. Source review workflow, normalized account identity and deduplication.
2. Synthetic fixtures, validation, import dry-run, provenance checks.
3. Internal authenticated read-only account list, filters and score breakdown.
4. Dynamic segment builder and campaign preview without delivery.
5. Legal and security review; separate environment; audited consent and suppression lifecycle.
6. Controlled pilot with approved sources and appropriately authorized business contacts.
7. Measure account coverage, data quality and incremental conversion; calibrate scoring.

## Test
Run schema.sql against a disposable dedicated PostgreSQL database, then tests.sql. Tests are SQL assertions with rollback. CI now runs on a dedicated disposable PostgreSQL 16 service, not the customer Supabase stack. access-tests.sql checks default privilege denial and RLS even after fixture read/execute grants. No real records are used. This does not provision application roles, authorize sending or deploy live infrastructure.
