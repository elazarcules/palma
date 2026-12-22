-- Reversible synthetic fixtures: policy authorization is NOT OS attestation.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('73000000-0000-0000-0000-000000000001','explorer@example.invalid',now(),'authenticated','authenticated'),
 ('73000000-0000-0000-0000-000000000002','outside@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('73100000-0000-0000-0000-000000000001','73000000-0000-0000-0000-000000000001',now(),now()),
 ('73100000-0000-0000-0000-000000000002','73000000-0000-0000-0000-000000000001',now(),now()),
 ('73100000-0000-0000-0000-000000000003','73000000-0000-0000-0000-000000000002',now(),now());
create temp table ef(k text primary key,v uuid);
grant select,insert on ef to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','73000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"73000000-0000-0000-0000-000000000001","session_id":"73100000-0000-0000-0000-000000000001"}',true);
insert into ef values('w',public.palma_bootstrap_personal());
insert into ef values('m',public.palma_create_matter((select v from ef where k='w'),'Synthetic explorer'));
do $$ begin
 if (public.palma_capture_policy((select v from ef where k='w'))->>'allow_exception')::boolean then raise exception 'default allows exception'; end if;
 begin perform public.palma_request_capture_exception((select v from ef where k='w'));raise exception 'default denied bypass';exception when insufficient_privilege then null;end;
 begin perform palma_private.set_capture_office_policy((select v from ef where k='w'),true,'fake');raise exception 'client config allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
select palma_private.set_capture_office_policy((select v from ef where k='w'),true,'synthetic-review');
set local role authenticated;
insert into ef values('x',public.palma_request_capture_exception((select v from ef where k='w')));
do $$ begin
 if public.palma_capture_policy((select v from ef where k='w'))->>'authorized_until' is not null then raise exception 'request became active';end if;
end $$;
select set_config('request.jwt.claims','{"sub":"73000000-0000-0000-0000-000000000001","session_id":"73100000-0000-0000-0000-000000000002"}',true);
do $$ begin
 begin perform public.palma_confirm_capture_exception((select v from ef where k='w'),(select v from ef where k='x'));raise exception 'cross-session confirmation';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claims','{"sub":"73000000-0000-0000-0000-000000000001","session_id":"73100000-0000-0000-0000-000000000001"}',true);
select public.palma_confirm_capture_exception((select v from ef where k='w'),(select v from ef where k='x'));
do $$ begin
 if public.palma_capture_policy((select v from ef where k='w'))->>'authorized_until' is null then raise exception 'missing authorized exception';end if;
 if public.palma_capture_policy((select v from ef where k='w'))->>'os_state'<>'unknown' then raise exception 'false OS attestation';end if;
 begin perform public.palma_confirm_capture_exception((select v from ef where k='w'),(select v from ef where k='x'));raise exception 'replayed confirmation';exception when insufficient_privilege then null;end;
end $$;
select public.palma_revoke_capture_exception((select v from ef where k='w'));
do $$ begin
 if public.palma_capture_policy((select v from ef where k='w'))->>'authorized_until' is not null then raise exception 'revoke ineffective';end if;
end $$;
insert into ef values('y',public.palma_request_capture_exception((select v from ef where k='w')));
reset role;
select palma_private.set_capture_office_policy((select v from ef where k='w'),false,'new-review');
set local role authenticated;
do $$ begin
 begin perform public.palma_confirm_capture_exception((select v from ef where k='w'),(select v from ef where k='y'));raise exception 'stale revision accepted';exception when insufficient_privilege then null;end;
end $$;
-- Create 55 distinct events; no fabricated server-origin capture.
do $$ declare i int; begin
 for i in 1..55 loop perform public.palma_report_screen_capture((select v from ef where k='w'),(select v from ef where k='m'),gen_random_uuid(),'android_callback_report');end loop;
 perform public.palma_export_matter_summary((select v from ef where k='w'),(select v from ef where k='m'));
end $$;
do $$ declare a jsonb;b jsonb; begin
 a:=public.palma_explore_case_activity((select v from ef where k='w'),(select v from ef where k='m'),'capture');
 if jsonb_array_length(a->'items')<>50 or a->'next'='null'::jsonb then raise exception 'page limit';end if;
 b:=public.palma_explore_case_activity((select v from ef where k='w'),(select v from ef where k='m'),'capture',(a->'next'->>'at')::timestamptz,a->'next'->>'id');
 if jsonb_array_length(b->'items')<>5 or b->'next'<>'null'::jsonb then raise exception 'keyset continuation';end if;
 if exists(select 1 from jsonb_array_elements(a->'items') x join jsonb_array_elements(b->'items') y on x->>'id'=y->>'id') then raise exception 'duplicate page';end if;
 a:=public.palma_explore_case_activity((select v from ef where k='w'),(select v from ef where k='m'),'export');
 if jsonb_array_length(a->'items')<>1 or a->'items'->0->>'kind'<>'matter.summary.generated' then raise exception 'filter failure';end if;
end $$;
select set_config('request.jwt.claim.sub','73000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"73000000-0000-0000-0000-000000000002","session_id":"73100000-0000-0000-0000-000000000003"}',true);
do $$ begin
 begin perform public.palma_explore_case_activity((select v from ef where k='w'),(select v from ef where k='m'),'all');raise exception 'outside audit';exception when insufficient_privilege then null;end;
 begin perform public.palma_capture_policy((select v from ef where k='w'));raise exception 'outside policy';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin
 if (select count(*) from palma_private.audit_access_events)<>3 then raise exception 'audit read record count';end if;
 if (select count(*) from palma_private.capture_policy_events where kind='exception.authorized')<>1 then raise exception 'policy history count';end if;
end $$;
rollback;
