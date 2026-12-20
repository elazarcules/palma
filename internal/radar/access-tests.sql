-- Separate disposable Radar database only. Test RLS with a non-owner role.
BEGIN;
CREATE ROLE radar_fixture_reader NOLOGIN NOSUPERUSER NOBYPASSRLS;
INSERT INTO radar.accounts(id,display_name,account_kind)
VALUES ('30000000-0000-0000-0000-000000000001','Synthetic firm','firm');
INSERT INTO radar.contact_permissions(account_id,contact_ref,channel,purpose,status,evidence_ref,expires_at)
VALUES ('30000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000002',
'email','test','granted','synthetic',now()+interval '1 day');
DO $$ BEGIN
 IF has_schema_privilege('radar_fixture_reader','radar','USAGE') THEN
  RAISE EXCEPTION 'unexpected schema access';
 END IF;
 IF has_table_privilege('radar_fixture_reader','radar.accounts','SELECT') THEN
  RAISE EXCEPTION 'unexpected table access';
 END IF;
END $$;
GRANT USAGE ON SCHEMA radar TO radar_fixture_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA radar TO radar_fixture_reader;
GRANT EXECUTE ON FUNCTION radar.has_active_permission(uuid,uuid,text,text) TO radar_fixture_reader;
SET LOCAL ROLE radar_fixture_reader;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM radar.accounts) OR EXISTS(SELECT 1 FROM radar.contact_permissions) THEN
  RAISE EXCEPTION 'RLS leaked fixture data';
 END IF;
 IF radar.has_active_permission('30000000-0000-0000-0000-000000000001',
 '30000000-0000-0000-0000-000000000002','email','test') THEN
  RAISE EXCEPTION 'permission gate leaked';
 END IF;
END $$;
RESET ROLE;
ROLLBACK;
