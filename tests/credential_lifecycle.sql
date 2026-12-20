-- Synthetic trust bridge: privileged attestations are fixtures, not real assertions.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('40000000-0000-0000-0000-000000000001','owner@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('41000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001',now(),now());
insert into palma_private.enrollment_approvals(id,actor,session_id,review_reference,expires_at)
values('42000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001','synthetic-review',clock_timestamp()+interval '5 minutes');
create temp table f(k text primary key,v uuid not null);
grant select,insert on f to authenticated,service_role;
set local role authenticated;
select set_config('request.jwt.claim.sub','40000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"40000000-0000-0000-0000-000000000001","session_id":"41000000-0000-0000-0000-000000000001"}',true);
insert into f values('w',public.palma_bootstrap_personal());
insert into f values('m',public.palma_create_matter((select v from f where k='w'),'Synthetic'));
insert into f values('r',public.palma_create_resource((select v from f where k='w'),(select v from f where k='m'),'document','Synthetic'));
do $$ begin
 begin
 perform public.palma_prepare_enrollment(auth.uid(),'41000000-0000-0000-0000-000000000001','42000000-0000-0000-0000-000000000001',repeat('a',43));
 raise exception 'client enrolled';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
do $$ begin
 begin
 perform public.palma_prepare_enrollment('40000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001',gen_random_uuid(),repeat('a',43));
 raise exception 'no approval accepted';
 exception when insufficient_privilege then null; end;
end $$;
select public.palma_prepare_enrollment('40000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001','42000000-0000-0000-0000-000000000001',repeat('a',43));
do $$ begin
 perform public.palma_take_enrollment('40000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001','42000000-0000-0000-0000-000000000001');
 begin
 perform public.palma_take_enrollment('40000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001','42000000-0000-0000-0000-000000000001');
 raise exception 'enrollment replay';
 exception when insufficient_privilege then null; end;
 perform public.palma_finish_enrollment('40000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001','42000000-0000-0000-0000-000000000001','synthetic-key','01',0);
 begin
 perform public.palma_finish_enrollment('40000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001','42000000-0000-0000-0000-000000000001','second-key','01',0);
 raise exception 'approval reused';
 exception when insufficient_privilege then null; end;
end $$;
insert into f values('c',public.palma_begin_share_challenge('40000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001',(select v from f where k='w'),(select v from f where k='r'),'guest@example.invalid','read',7,repeat('b',43),array['synthetic-key']));
do $$ begin
 begin
 perform public.palma_issue_share_proof('40000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001',gen_random_uuid(),(select v from f where k='w'),(select v from f where k='r'),'guest@example.invalid','read',7);
 raise exception 'legacy issuer available';
 exception when insufficient_privilege then null; end;
 begin
 perform public.palma_finish_share_challenge('40000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001',(select v from f where k='c'),'synthetic-key',0,1);
 raise exception 'unclaimed challenge accepted';
 exception when insufficient_privilege then null; end;
 perform public.palma_take_share_challenge('40000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001',(select v from f where k='c'));
 begin
 perform public.palma_take_share_challenge('40000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001',(select v from f where k='c'));
 raise exception 'challenge replay';
 exception when insufficient_privilege then null; end;
end $$;
insert into f values('p',public.palma_finish_share_challenge('40000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001',(select v from f where k='c'),'synthetic-key',0,1));
reset role;
do $$ begin
 if (select counter from palma_private.credentials where id='synthetic-key')<>1 then raise exception 'counter not updated'; end if;
 if (select credential_id from palma_private.share_proofs where id=(select v from f where k='p')) is distinct from 'synthetic-key' then raise exception 'proof not bound'; end if;
end $$;
select palma_private.revoke_credential('40000000-0000-0000-0000-000000000001','synthetic-key');
set local role authenticated;
do $$ begin
 begin
 perform public.palma_invite_object_verified((select v from f where k='w'),(select v from f where k='r'),'guest@example.invalid','read',7,(select v from f where k='p'));
 raise exception 'revoked credential proof accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if exists(select 1 from palma_private.object_grants) then raise exception 'unexpected sharing'; end if;
 if (select count(*) from palma_private.identity_events)<>3 then raise exception 'missing identity events'; end if;
end $$;
rollback;
\echo 'Palma credential lifecycle assertions passed'
