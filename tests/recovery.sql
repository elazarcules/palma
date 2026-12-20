-- Local synthetic fixtures. Operator reviews and attestation are simulated.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('50000000-0000-0000-0000-000000000001','recovery@example.invalid',now(),'authenticated','authenticated'),
 ('50000000-0000-0000-0000-000000000002','other@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('51000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000001',now(),now()),
 ('51000000-0000-0000-0000-000000000002','50000000-0000-0000-0000-000000000001',now(),now()),
 ('51000000-0000-0000-0000-000000000004','50000000-0000-0000-0000-000000000002',now(),now());
insert into palma_private.credentials(id,user_id,public_key,counter) values
 ('old-key','50000000-0000-0000-0000-000000000001',decode('01','hex'),0);
create temp table rec(k text primary key,v uuid not null);
grant select,insert on rec to authenticated,service_role;
set local role authenticated;
select set_config('request.jwt.claim.sub','50000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"50000000-0000-0000-0000-000000000001","session_id":"51000000-0000-0000-0000-000000000001"}',true);
insert into rec values('w',public.palma_bootstrap_personal());
insert into rec values('m',public.palma_create_matter((select v from rec where k='w'),'Synthetic'));
insert into rec values('r',public.palma_create_resource((select v from rec where k='w'),(select v from rec where k='m'),'document','Synthetic'));
do $$ begin
 if (select count(*) from public.resources)<>1 then raise exception 'initial session failed'; end if;
 begin
 perform palma_private.start_recovery(auth.uid(),'fake');
 raise exception 'client operator action allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
select palma_private.block_identity_session('50000000-0000-0000-0000-000000000001','51000000-0000-0000-0000-000000000001','incident-test');
set local role authenticated;
do $$ begin
 if exists(select 1 from public.resources) then raise exception 'blocked JWT leaked'; end if;
 begin
 perform public.palma_bootstrap_personal();
 raise exception 'blocked JWT mutation';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"50000000-0000-0000-0000-000000000001","session_id":"51000000-0000-0000-0000-000000000002"}',true);
do $$ begin
 if (select count(*) from public.resources)<>1 then raise exception 'unrelated session blocked'; end if;
end $$;
reset role;
-- A pending outbound grant is revoked by full account recovery.
insert into palma_private.object_grants(workspace_id,resource_id,grantor,recipient_email,action,expires_at)
values((select v from rec where k='w'),(select v from rec where k='r'),'50000000-0000-0000-0000-000000000001','guest@example.invalid','read',now()+interval '7 days');
insert into rec values('incident',palma_private.start_recovery('50000000-0000-0000-0000-000000000001','first-review'));
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('51000000-0000-0000-0000-000000000003','50000000-0000-0000-0000-000000000001',clock_timestamp()+interval '1 second',now());
do $$ begin
 if exists(select 1 from palma_private.credentials where revoked_at is null) then raise exception 'old credential active'; end if;
 if exists(select 1 from palma_private.object_grants where state<>'revoked') then raise exception 'outbound grant active'; end if;
 begin
 perform palma_private.review_recovery('50000000-0000-0000-0000-000000000001',(select v from rec where k='incident'),'51000000-0000-0000-0000-000000000003','second-review');
 raise exception 'delay bypassed';
 exception when insufficient_privilege then null; end;
end $$;
-- Advance the recovery clock in fixture only, without sleeping 24 hours.
update palma_private.recovery_state set review_after=clock_timestamp()-interval '1 second';
do $$ begin
 begin
 perform palma_private.review_recovery('50000000-0000-0000-0000-000000000001',(select v from rec where k='incident'),'51000000-0000-0000-0000-000000000003','first-review');
 raise exception 'review reference reused';
 exception when insufficient_privilege then null; end;
 begin
 perform palma_private.review_recovery('50000000-0000-0000-0000-000000000001',(select v from rec where k='incident'),'51000000-0000-0000-0000-000000000002','second-review');
 raise exception 'old session approved';
 exception when insufficient_privilege then null; end;
end $$;
insert into rec values('approval',palma_private.review_recovery('50000000-0000-0000-0000-000000000001',(select v from rec where k='incident'),'51000000-0000-0000-0000-000000000003','second-review'));
do $$ begin
 begin
 perform palma_private.restore_recovery('50000000-0000-0000-0000-000000000001',(select v from rec where k='incident'),'restore');
 raise exception 'restored before enrollment';
 exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"50000000-0000-0000-0000-000000000001","session_id":"51000000-0000-0000-0000-000000000003"}',true);
do $$ begin
 if exists(select 1 from public.resources) then raise exception 'reviewed session escaped lockdown'; end if;
end $$;
reset role;
set local role service_role;
select public.palma_prepare_enrollment('50000000-0000-0000-0000-000000000001','51000000-0000-0000-0000-000000000003',(select v from rec where k='approval'),repeat('a',43));
select public.palma_take_enrollment('50000000-0000-0000-0000-000000000001','51000000-0000-0000-0000-000000000003',(select v from rec where k='approval'));
select public.palma_finish_enrollment('50000000-0000-0000-0000-000000000001','51000000-0000-0000-0000-000000000003',(select v from rec where k='approval'),'new-key','01',0);
reset role;
select palma_private.restore_recovery('50000000-0000-0000-0000-000000000001',(select v from rec where k='incident'),'restore');
set local role authenticated;
do $$ begin
 if (select count(*) from public.resources)<>1 then raise exception 'recovery session not restored'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"50000000-0000-0000-0000-000000000001","session_id":"51000000-0000-0000-0000-000000000002"}',true);
do $$ begin
 if exists(select 1 from public.resources) then raise exception 'old session revived'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"50000000-0000-0000-0000-000000000001","session_id":"51000000-0000-0000-0000-000000000004"}',true);
do $$ begin
 if exists(select 1 from public.resources) then raise exception 'foreign session accepted'; end if;
end $$;
reset role;
do $$ begin
 if (select count(*) from palma_private.recovery_events)<>4 then raise exception 'recovery audit missing'; end if;
 if exists(select 1 from palma_private.object_grants where state<>'revoked') then raise exception 'outbound grant revived'; end if;
end $$;
rollback;
\echo 'Palma recovery and session assertions passed'
