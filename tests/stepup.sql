-- Synthetic DB proof fixtures; no real WebAuthn assertion in these SQL tests.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('30000000-0000-0000-0000-000000000001','owner@example.invalid',now(),'authenticated','authenticated'),
 ('30000000-0000-0000-0000-000000000002','other@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('31000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',now(),now()),
 ('31000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000001',now(),now());
-- Rolled-back fixture ONLY; no credential cryptography in these SQL assertions.
create function public.palma_test_issue_share_proof(a uuid,s uuid,c uuid,w uuid,r uuid,e text,act text,d integer)
returns uuid language plpgsql security definer set search_path='' as $fixture$
declare p uuid;
begin
 p:=public.palma_issue_share_proof(a,s,c,w,r,e,act,d);
 insert into palma_private.credentials(id,user_id,public_key,counter)
 values('fixture-'||a::text,a,decode('01','hex'),0) on conflict(id) do nothing;
 update palma_private.share_proofs set credential_id='fixture-'||a::text where id=p;
 return p;
end $fixture$;
revoke all on function public.palma_test_issue_share_proof(uuid,uuid,uuid,uuid,uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.palma_test_issue_share_proof(uuid,uuid,uuid,uuid,uuid,text,text,integer) to service_role;
create temp table sfixture(k text primary key,v uuid not null);
grant select,insert on sfixture to authenticated,service_role;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-0000-0000-000000000001","session_id":"31000000-0000-0000-0000-000000000001"}',true);
insert into sfixture values('w',public.palma_bootstrap_personal());
insert into sfixture values('m',public.palma_create_matter((select v from sfixture where k='w'),'Synthetic matter'));
insert into sfixture values('r',public.palma_create_resource((select v from sfixture where k='w'),(select v from sfixture where k='m'),'document','Synthetic doc'));
do $$ begin
 begin
 perform public.palma_invite_object((select v from sfixture where k='w'),(select v from sfixture where k='r'),'guest@example.invalid','read');
 raise exception 'old unguarded RPC allowed';
 exception when insufficient_privilege then null; end;
 begin
 perform public.palma_issue_share_proof(auth.uid(),'31000000-0000-0000-0000-000000000001',gen_random_uuid(),(select v from sfixture where k='w'),(select v from sfixture where k='r'),'guest@example.invalid','read',7);
 raise exception 'user minted proof';
 exception when insufficient_privilege then null; end;
 begin
 perform public.palma_invite_object_verified((select v from sfixture where k='w'),(select v from sfixture where k='r'),'guest@example.invalid','read',7,gen_random_uuid());
 raise exception 'no proof accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
insert into sfixture values('proof',public.palma_test_issue_share_proof('30000000-0000-0000-0000-000000000001','31000000-0000-0000-0000-000000000001','32000000-0000-0000-0000-000000000001',(select v from sfixture where k='w'),(select v from sfixture where k='r'),'guest@example.invalid','read',7));
do $$ begin
 begin
 perform public.palma_test_issue_share_proof('30000000-0000-0000-0000-000000000001','31000000-0000-0000-0000-000000000001','32000000-0000-0000-0000-000000000001',(select v from sfixture where k='w'),(select v from sfixture where k='r'),'guest@example.invalid','read',7);
 raise exception 'duplicate challenge accepted';
 exception when unique_violation then null; end;
end $$;
reset role;
set local role authenticated;
do $$ begin
 begin
 perform public.palma_invite_object_verified((select v from sfixture where k='w'),(select v from sfixture where k='r'),'changed@example.invalid','read',7,(select v from sfixture where k='proof'));
 raise exception 'changed recipient accepted';
 exception when insufficient_privilege then null; end;
 begin
 perform public.palma_invite_object_verified((select v from sfixture where k='w'),(select v from sfixture where k='r'),'guest@example.invalid','read',30,(select v from sfixture where k='proof'));
 raise exception 'changed duration accepted';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"30000000-0000-0000-0000-000000000001","session_id":"31000000-0000-0000-0000-000000000002"}',true);
do $$ begin
 begin
 perform public.palma_invite_object_verified((select v from sfixture where k='w'),(select v from sfixture where k='r'),'guest@example.invalid','read',7,(select v from sfixture where k='proof'));
 raise exception 'cross session proof accepted';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"30000000-0000-0000-0000-000000000001","session_id":"31000000-0000-0000-0000-000000000001"}',true);
-- Do not print invitation bearer token in CI.
insert into sfixture select 'grant',grant_id from public.palma_invite_object_verified((select v from sfixture where k='w'),(select v from sfixture where k='r'),'guest@example.invalid','read',7,(select v from sfixture where k='proof'));
do $$ begin
 begin
 perform public.palma_invite_object_verified((select v from sfixture where k='w'),(select v from sfixture where k='r'),'guest@example.invalid','read',7,(select v from sfixture where k='proof'));
 raise exception 'proof replay allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into sfixture values('expired',public.palma_test_issue_share_proof('30000000-0000-0000-0000-000000000001','31000000-0000-0000-0000-000000000001',gen_random_uuid(),(select v from sfixture where k='w'),(select v from sfixture where k='r'),'guest@example.invalid','read',7));
update palma_private.share_proofs set expires_at=clock_timestamp()-interval '1 second' where id=(select v from sfixture where k='expired');
insert into sfixture values('revoked',public.palma_test_issue_share_proof('30000000-0000-0000-0000-000000000001','31000000-0000-0000-0000-000000000001',gen_random_uuid(),(select v from sfixture where k='w'),(select v from sfixture where k='r'),'guest@example.invalid','read',7));
set local role authenticated;
do $$ begin
 begin
 perform public.palma_invite_object_verified((select v from sfixture where k='w'),(select v from sfixture where k='r'),'guest@example.invalid','read',7,(select v from sfixture where k='expired'));
 raise exception 'expired proof accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
delete from auth.sessions where id='31000000-0000-0000-0000-000000000001';
set local role authenticated;
do $$ begin
 begin
 perform public.palma_invite_object_verified((select v from sfixture where k='w'),(select v from sfixture where k='r'),'guest@example.invalid','read',7,(select v from sfixture where k='revoked'));
 raise exception 'deleted session accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from palma_private.object_grants)<>1 then raise exception 'unexpected share effect'; end if;
 if (select count(*) from palma_private.share_proofs where consumed_at is not null)<>1 then raise exception 'proof consumption mismatch'; end if;
end $$;
rollback;
\echo 'Palma share step-up assertions passed'
