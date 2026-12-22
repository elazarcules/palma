-- Synthetic reports, not real screenshots. Local DB only.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('70000000-0000-0000-0000-000000000001','audit-owner@example.invalid',now(),'authenticated','authenticated'),
 ('70000000-0000-0000-0000-000000000002','audit-other@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('71000000-0000-0000-0000-000000000001','70000000-0000-0000-0000-000000000001',now(),now()),
 ('71000000-0000-0000-0000-000000000002','70000000-0000-0000-0000-000000000002',now(),now());
create temp table af(k text primary key,v uuid);
grant select,insert on af to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','70000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"70000000-0000-0000-0000-000000000001","session_id":"71000000-0000-0000-0000-000000000001"}',true);
insert into af values('w',public.palma_bootstrap_personal());
insert into af values('m',public.palma_create_matter((select v from af where k='w'),'Synthetic case'));
insert into af values('m2',public.palma_create_matter((select v from af where k='w'),'Other case'));
insert into af values('doc',public.palma_create_resource((select v from af where k='w'),(select v from af where k='m'),'document','Visible'));
insert into af values('hidden',public.palma_create_resource((select v from af where k='w'),(select v from af where k='m'),'document','Denied'));
reset role;
insert into palma_private.resource_denials values((select v from af where k='w'),(select v from af where k='hidden'),'70000000-0000-0000-0000-000000000001');
set local role authenticated;
insert into af values('event',public.palma_report_screen_capture((select v from af where k='w'),(select v from af where k='m'),'72000000-0000-0000-0000-000000000001','android_callback_report'));
do $$ declare x jsonb; begin
 if public.palma_report_screen_capture((select v from af where k='w'),(select v from af where k='m'),'72000000-0000-0000-0000-000000000001','android_callback_report')<>(select v from af where k='event') then raise exception 'retry changed event'; end if;
 begin
 perform public.palma_report_screen_capture((select v from af where k='w'),(select v from af where k='m2'),'72000000-0000-0000-0000-000000000001','android_callback_report');
 raise exception 'request conflict allowed';
 exception when invalid_parameter_value then null; end;
 begin
 perform public.palma_report_screen_capture((select v from af where k='w'),(select v from af where k='m'),gen_random_uuid(),'server');
 raise exception 'client claimed server evidence';
 exception when invalid_parameter_value then null; end;
 x:=public.palma_export_matter_summary((select v from af where k='w'),(select v from af where k='m'));
 if jsonb_array_length(x->'resources')<>1 or x->'resources'->0->>'title'<>'Visible' then raise exception 'export leaked denied resource'; end if;
 if encode(extensions.digest(convert_to(x->>'export_text','UTF8'),'sha256'),'hex') is distinct from x->>'sha256' then raise exception 'receipt digest mismatch'; end if;
 if (x->>'export_text')::jsonb is distinct from x-'export_text'-'sha256' then raise exception 'export snapshot mismatch'; end if;
 if (select count(*) from public.palma_list_case_activity((select v from af where k='w'),(select v from af where k='m')) where kind='resource.created')<>1 then raise exception 'denied resource activity leaked'; end if;
 if (select count(*) from public.palma_list_professional_events((select v from af where k='w'),(select v from af where k='m')))<>2 then raise exception 'missing receipts'; end if;
 if exists(select 1 from public.palma_list_professional_events((select v from af where k='w'),(select v from af where k='m2'))) then raise exception 'cross-case leak'; end if;
 begin
 delete from palma_private.professional_events;
 raise exception 'client deleted audit';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into public.memberships(workspace_id,user_id,role) values((select v from af where k='w'),'70000000-0000-0000-0000-000000000002','admin');
set local role authenticated;
select set_config('request.jwt.claim.sub','70000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"70000000-0000-0000-0000-000000000002","session_id":"71000000-0000-0000-0000-000000000002"}',true);
do $$ begin
 begin
 perform public.palma_list_professional_events((select v from af where k='w'),(select v from af where k='m'));
 raise exception 'admin bypass';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into public.matter_participants(workspace_id,matter_id,user_id,can_share) values((select v from af where k='w'),(select v from af where k='m'),'70000000-0000-0000-0000-000000000002',false);
set local role authenticated;
do $$ begin
 if exists(select 1 from public.palma_list_professional_events((select v from af where k='w'),(select v from af where k='m'))) then raise exception 'other actor audit leak'; end if;
 begin
 perform public.palma_export_matter_summary((select v from af where k='w'),(select v from af where k='m'));
 raise exception 'nonsharing participant exported';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into palma_private.professional_auditors values((select v from af where k='w'),(select v from af where k='m'),'70000000-0000-0000-0000-000000000002');
set local role authenticated;
do $$ begin
 if (select count(*) from public.palma_list_professional_events((select v from af where k='w'),(select v from af where k='m')))<>2 then raise exception 'reviewer cannot review'; end if;
end $$;
reset role;
insert into palma_private.matter_denials values((select v from af where k='w'),(select v from af where k='m'),'70000000-0000-0000-0000-000000000002');
set local role authenticated;
do $$ begin
 begin
 perform public.palma_list_professional_events((select v from af where k='w'),(select v from af where k='m'));
 raise exception 'revoked reviewer leak';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
