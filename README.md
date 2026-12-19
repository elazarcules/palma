# Palma — Production Core 3.1

Development-only PostgreSQL/Supabase foundation for a collaborative legal workspace. New code, synthetic fixtures only. No legacy code or live database is connected.

## Local setup
Install Docker, Supabase CLI and psql. From the repository root:
```sh
supabase start
supabase db reset --local --no-seed
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f tests/rls.sql
```
These commands are for a disposable LOCAL project only. Never link this project to production.

The migration provides confirmed-user identity, personal/firm workspaces, matter participants, explicit denies, object grants, one-time email-bound invitations, RLS reads and server-side RPC writes. The tests simulate authenticated JWT claims at the database role boundary. They do not exercise the full Auth HTTP lifecycle.

No UI, file upload/download, external email delivery, production session lifecycle, MFA enforcement, billing, AI integration or deployment is implemented in this branch. Review and pass CI before merging. See docs/SECURITY.md.
