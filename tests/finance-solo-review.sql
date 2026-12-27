\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('10000000-0000-0000-0000-000000000091','solo@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000092','second@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000091','10000000-0000-0000-0000-000000000091',now(),now());
create temp table ft(k text primary key,v uuid not null);
grant select,insert on ft to authenticated;
insert into ft values('w',gen_random_uuid()),('e',gen_random_uuid()),('m',gen_random_uuid()),('op',gen_random_uuid());
insert into public.workspaces(id,name,kind) values((select v from ft where k='w'),'Synthetic solo firm','firm');
insert into public.memberships(workspace_id,user_id,role) values((select v from ft where k='w'),'10000000-0000-0000-0000-000000000091','owner');
insert into palma_private.finance_entities(id,workspace_id,label) values((select v from ft where k='e'),(select v from ft where k='w'),'Synthetic solo entity');
insert into palma_private.finance_terms_grants(workspace_id,entity_id,actor,permission) values((select v from ft where k='w'),(select v from ft where k='e'),'10000000-0000-0000-0000-000000000091','edit');
insert into public.matters(id,workspace_id,title) values((select v from ft where k='m'),(select v from ft where k='w'),'Synthetic matter');
insert into public.matter_participants(workspace_id,matter_id,user_id,can_share) values((select v from ft where k='w'),(select v from ft where k='m'),'10000000-0000-0000-0000-000000000091',true);
do $$begin
 if has_table_privilege('authenticated','palma_private.finance_solo_review_policies','INSERT') or has_function_privilege('authenticated','palma_private.finance_solo_review_access(uuid,uuid,uuid)','EXECUTE') then raise exception 'Direct policy grant';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');m uuid:=(select v from ft where k='m');c uuid;p uuid;t uuid;a uuid;b jsonb;r jsonb;begin
 r:=public.palma_party_command(w,gen_random_uuid(),'create',null,m,'Client fixture','individual','client',null);c:=(r->>'party')::uuid;
 r:=public.palma_party_command(w,gen_random_uuid(),'create',null,m,'Payer fixture','organization','payer',null);p:=(r->>'party')::uuid;
 r:=public.palma_finance_term_save(w,e,null,gen_random_uuid(),0,'fee-template','Fixed fixture','2026-01-01',null,'{"currency":"ILS","items":[{"id":"a","kind":"fixed","amount":50000}]}');t:=(r->>'object')::uuid;
 b:=jsonb_build_array(jsonb_build_object('party',c,'role','client'),jsonb_build_object('party',p,'role','payer'));
 r:=public.palma_finance_agreement_save_bound(w,e,m,null,gen_random_uuid(),0,t,1,null,null,'2027-01-01',null,b);a:=(r->>'agreement')::uuid;
 insert into ft values('a',a),('c',c),('p',p),('t',t);
 if public.palma_finance_snapshot_read(w,e,m,a,1)->>'canCreate' is distinct from 'false' then raise exception 'Unreviewed snapshot';end if;
 begin perform public.palma_finance_snapshot_create(w,e,m,a,1);raise exception 'Unreviewed creation';exception when insufficient_privilege then null;end;
 if public.palma_finance_review_status(w,e,m,a,1)->>'canSelfReview' is distinct from 'false' then raise exception 'Implicit solo access';end if;
 begin perform public.palma_finance_review_command(w,e,m,a,1,gen_random_uuid(),'self-review');raise exception 'Unprovisioned self-review';exception when insufficient_privilege then null;end;
end$$;
reset role;
insert into palma_private.finance_solo_review_policies(workspace_id,entity_id,actor,active) values((select v from ft where k='w'),(select v from ft where k='e'),'10000000-0000-0000-0000-000000000091',true);
set local role authenticated;
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');m uuid:=(select v from ft where k='m');a uuid:=(select v from ft where k='a');op uuid:=(select v from ft where k='op');r jsonb;b jsonb;begin
 r:=public.palma_finance_review_status(w,e,m,a,1);
 if r->>'canSelfReview' is distinct from 'true' or r->>'canDecide' is distinct from 'false' then raise exception 'Solo capability %',r;end if;
 begin perform public.palma_finance_review_command(w,e,m,a,1,gen_random_uuid(),'approve');raise exception 'Independent approval bypass';exception when insufficient_privilege then null;end;
 r:=public.palma_finance_review_command(w,e,m,a,1,op,'self-review');
 if r->>'state' is distinct from 'self-reviewed' or r->>'postable' is distinct from 'false' or r#>>'{events,0,action}' is distinct from 'self-review' or r->>'canSelfReview' is distinct from 'false' then raise exception 'Unsafe self review %',r;end if;
 r:=public.palma_finance_snapshot_create(w,e,m,a,1);
 if r->>'status' is distinct from 'saved' or r->>'postable' is distinct from 'false' or r#>>'{payload,review,state}' is distinct from 'self-reviewed' or r#>>'{payload,signed}' is distinct from 'false' or r#>>'{payload,template,terms,items,0,amount}' is distinct from '50000' or jsonb_array_length(r#>'{payload,parties}')<>2 or length(r->>'digest')<>64 then raise exception 'Snapshot invalid %',r;end if;
 if public.palma_finance_snapshot_create(w,e,m,a,1)->>'digest' is distinct from r->>'digest' or public.palma_finance_snapshot_create(w,e,m,a,1)->>'replayed' is distinct from 'true' then raise exception 'Snapshot replay';end if;
 if public.palma_finance_review_command(w,e,m,a,1,op,'self-review')->>'replayed' is distinct from 'true' then raise exception 'Replay';end if;
 begin perform public.palma_finance_review_command(w,e,m,a,1,gen_random_uuid(),'self-review');raise exception 'Duplicate decision';exception when insufficient_privilege then null;end;
 b:=jsonb_build_array(jsonb_build_object('party',(select v from ft where k='c'),'role','client'),jsonb_build_object('party',(select v from ft where k='p'),'role','payer'));
 perform public.palma_finance_agreement_save_bound(w,e,m,a,gen_random_uuid(),1,(select v from ft where k='t'),1,null,null,'2027-02-01',null,b);
 if public.palma_finance_review_status(w,e,m,a,2)->>'state' is distinct from 'draft' then raise exception 'Attestation inherited';end if;
 if public.palma_finance_review_command(w,e,m,a,1,gen_random_uuid(),'self-review')->>'status' is distinct from 'conflict' then raise exception 'Stale review';end if;
end$$;
reset role;
do $$begin
 if has_table_privilege('authenticated','palma_private.finance_agreement_snapshots','SELECT') or has_function_privilege('anon','public.palma_finance_snapshot_read(uuid,uuid,uuid,uuid,integer)','EXECUTE') then raise exception 'Snapshot direct access';end if;
 if not exists(select 1 from palma_private.finance_agreement_snapshots where digest=encode(sha256(convert_to(payload_text,'UTF8')),'hex')) then raise exception 'Snapshot digest mismatch';end if;
 begin delete from palma_private.finance_agreement_snapshots;raise exception 'Mutable snapshot';exception when object_not_in_prerequisite_state then null;end;
end$$;
update palma_private.finance_entities set label='Changed label fixture' where id=(select v from ft where k='e');
insert into public.memberships(workspace_id,user_id,role) values((select v from ft where k='w'),'10000000-0000-0000-0000-000000000092','staff');
set local role authenticated;
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');m uuid:=(select v from ft where k='m');a uuid:=(select v from ft where k='a');begin
 if public.palma_finance_review_status(w,e,m,a,2)->>'canSelfReview' is distinct from 'false' then raise exception 'Shared firm self-review';end if;
 begin perform public.palma_finance_review_command(w,e,m,a,2,gen_random_uuid(),'self-review');raise exception 'Shared firm decision';exception when insufficient_privilege then null;end;
 begin perform public.palma_finance_review_command(w,e,m,a,1,(select v from ft where k='op'),'self-review');raise exception 'Shared firm replay';exception when insufficient_privilege then null;end;
 if public.palma_finance_snapshot_read(w,e,m,a,1)#>>'{payload,entity,label}' is distinct from 'Synthetic solo entity' then raise exception 'Frozen label changed';end if;
 if public.palma_finance_snapshot_read(w,e,m,a,2)->>'status' is distinct from 'missing' then raise exception 'Snapshot inherited';end if;
 if public.palma_finance_review_status(w,e,m,a,1)->>'state' is distinct from 'self-reviewed' then raise exception 'Historical record lost';end if;
end$$;
reset role;
update public.memberships set active=false where workspace_id=(select v from ft where k='w') and user_id='10000000-0000-0000-0000-000000000092';
update palma_private.finance_solo_review_policies set active=false where entity_id=(select v from ft where k='e');
set local role authenticated;
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');m uuid:=(select v from ft where k='m');a uuid:=(select v from ft where k='a');begin
 if public.palma_finance_review_status(w,e,m,a,2)->>'canSelfReview' is distinct from 'false' then raise exception 'Revoked policy';end if;
 begin perform public.palma_finance_review_command(w,e,m,a,2,gen_random_uuid(),'self-review');raise exception 'Revoked decision';exception when insufficient_privilege then null;end;
end$$;
rollback;
