# Palma rate intake

Reads official public rates, checks their exact shape and sends them to the append-only log. See [sources and limits](../../docs/CALCULATORS.md#rate-sources).

- `node --test workers/rates/*.test.mjs`: parsers and fetch rules, without network.
- `node workers/rates/run.mjs --check`: reads the live sources and stores nothing.
- `node workers/rates/run.mjs`: stores to the disposable local Supabase stack. Requires `PALMA_LOCAL_SERVICE_ROLE_KEY`.

Fixtures are unedited public responses captured on 2026-12-30.

Official past rates are in `history/`. See [rate history](../../docs/CALCULATORS.md#rate-history).
