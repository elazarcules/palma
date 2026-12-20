BEGIN;
DO $$
DECLARE
 a uuid;
 b uuid;
 c uuid := gen_random_uuid();
 actual integer;
BEGIN
 INSERT INTO radar.accounts(display_name,account_kind) VALUES ('Synthetic account A','firm') RETURNING id INTO a;
 INSERT INTO radar.accounts(display_name,account_kind) VALUES ('Synthetic account B','firm') RETURNING id INTO b;
 INSERT INTO radar.opportunities(account_id,fit,timing,revenue_potential,expressed_interest)
 VALUES(a,40,25,20,15) RETURNING score INTO actual;
 IF actual <> 100 THEN RAISE EXCEPTION 'incorrect score'; END IF;
 IF radar.has_active_permission(a,c,'email','product') THEN RAISE EXCEPTION 'unknown allowed'; END IF;
 INSERT INTO radar.contact_permissions(account_id,contact_ref,channel,purpose,status,evidence_ref,expires_at)
 VALUES(a,c,'email','product','granted','synthetic-evidence',now()+interval '1 day');
 IF NOT radar.has_active_permission(a,c,'email','product') THEN RAISE EXCEPTION 'valid permission denied'; END IF;
 IF radar.has_active_permission(a,c,'sms','product') OR radar.has_active_permission(b,c,'email','product') OR radar.has_active_permission(a,c,'email','other') THEN
 RAISE EXCEPTION 'permission scope bypass'; END IF;
 UPDATE radar.contact_permissions SET recorded_at=now()-interval '2 days', expires_at=now()-interval '1 day' WHERE account_id=a AND contact_ref=c;
 IF radar.has_active_permission(a,c,'email','product') THEN RAISE EXCEPTION 'expired permission allowed'; END IF;
 UPDATE radar.contact_permissions SET recorded_at=now(),expires_at=now()+interval '1 day' WHERE account_id=a AND contact_ref=c;
 INSERT INTO radar.suppressions(contact_ref,channel) VALUES(c,'all');
 IF radar.has_active_permission(a,c,'email','product') THEN RAISE EXCEPTION 'suppression bypass'; END IF;
 DELETE FROM radar.suppressions WHERE contact_ref=c;
 UPDATE radar.contact_permissions SET status='revoked' WHERE account_id=a AND contact_ref=c;
 IF radar.has_active_permission(a,c,'email','product') THEN RAISE EXCEPTION 'revocation bypass'; END IF;
END;
$$;
ROLLBACK;
