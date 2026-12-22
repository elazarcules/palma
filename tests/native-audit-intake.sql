-- Local synthetic client reports. These are NOT actual screenshots.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('74000000-0000-0000-0000-000000000001','bridge@example.invalid',now(),'authenticated','authenticated'),
 ('74000000-0000-0000-0000-000000000002','outsider@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('74100000-0000-0000-0000-000000000001','74000000-0000-0000-0000-000000000001',now(),now()),
 ('74100000-0000-0000-0000-000000000002','74000000-0000-0000-0000-000000000001',now(),now()),
 ('74100000-0000-0000-0000-000000000003','74000000-0000-0000-0000-000000000002',now(),now());
create temp table bf(k text primary key,v uuid);grant select,insert on bf to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','74000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"74000000-0000-0000-0000-000000000001","session_id":"74100000-0000-0000-0000-000000000001"}',true);
insert into bf values('w',public.palma_bootstrap_personal());
insert into bf values('m',public.palma_create_matter((select v from bf where k='w'),'Synthetic bridge'));
insert into bf values('receipt',(public.palma_ingest_capture_report((select v from bf where k='w'),(select v from bf where k='m'),'74200000-0000-0000-0000-000000000001','android_callback_report',now()-interval '1 hour')->>'receipt')::uuid);
select set_config('request.jwt.claims','{"sub":"74000000-0000-0000-0000-000000000001","session_id":"74100000-0000-0000-0000-000000000002"}',true);
do $$ declare r jsonb; begin
 r:=public.palma_ingest_capture_report((select v from bf where k='w'),(select v from bf where k='m'),'74200000-0000-0000-0000-000000000001','android_callback_report',now()-interval '1 hour');
 if (r->>'receipt')::uuid is distinct from (select v from bf where k='receipt') or r->>'assurance'<>'client_report_only' then raise exception 'retry mismatch';end if;
 if (r->>'reported_at')::timestamptz >= (r->>'received_at')::timestamptz then raise exception 'clock distinction lost';end if;
 begin perform public.palma_ingest_capture_report((select v from bf where k='w'),null,'74200000-0000-0000-0000-000000000001','android_callback_report',now()-interval '1 hour');raise exception 'scope change accepted';exception when invalid_parameter_value then null;end;
 begin perform public.palma_ingest_capture_report((select v from bf where k='w'),(select v from bf where k='m'),gen_random_uuid(),'server',now());raise exception 'false provenance';exception when invalid_parameter_value then null;end;
 begin perform public.palma_ingest_capture_report((select v from bf where k='w'),null,gen_random_uuid(),'ios_callback_report',now()+interval '1 day');raise exception 'future timestamp accepted';exception when invalid_parameter_value then null;end;
 perform public.palma_ingest_capture_report((select v from bf where k='w'),null,gen_random_uuid(),'ios_callback_report',now());
 if (select count(*) from public.palma_list_unassigned_capture_reports((select v from bf where k='w')))<>1 then raise exception 'missing unassigned report';end if;
 r:=public.palma_explore_case_activity((select v from bf where k='w'),(select v from bf where k='m'),'capture');
 if jsonb_array_length(r->'items')<>1 then raise exception 'unassigned attributed to case';end if;
 if (r->'items'->0->>'reported_at')::timestamptz is distinct from now()-interval '1 hour' then raise exception 'reported timestamp omitted';end if;
end $$;
select set_config('request.jwt.claim.sub','74000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"74000000-0000-0000-0000-000000000002","session_id":"74100000-0000-0000-0000-000000000003"}',true);
do $$ begin
 begin perform public.palma_ingest_capture_report((select v from bf where k='w'),(select v from bf where k='m'),gen_random_uuid(),'android_callback_report',now());raise exception 'outside report';exception when insufficient_privilege then null;end;
 begin perform public.palma_list_unassigned_capture_reports((select v from bf where k='w'));raise exception 'outside read';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin
 if (select count(*) from palma_private.professional_events)<>2 then raise exception 'duplicate receipt';end if;
 if (select session_id from palma_private.professional_events where id=(select v from bf where k='receipt'))<>'74100000-0000-0000-0000-000000000001'::uuid then raise exception 'receipt session rewritten';end if;
end $$;
rollback;
