\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('10000000-0000-0000-0000-000000000011','intake-a@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000012','intake-b@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000011','10000000-0000-0000-0000-000000000011',now(),now()),
 ('90000000-0000-0000-0000-000000000012','10000000-0000-0000-0000-000000000012',now(),now());
create temp table fixture(k text primary key,v uuid);
grant select,insert on fixture to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000011',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000011","session_id":"90000000-0000-0000-0000-000000000011"}',true);
insert into fixture values('w',public.palma_create_workspace('Intake fixture','firm'));
insert into fixture values('m',public.palma_create_client_matter((select v from fixture where k='w'),'Case','Client fixture','aa000000-0000-4000-8000-000000000001'));
do $$ begin
 if (select count(client_name) from public.matter_intakes)<>1 then raise exception 'intake unavailable'; end if;
 begin
  update public.matter_intakes set client_name='not allowed';
  raise exception 'direct update accepted';
 exception when insufficient_privilege then null; end;
 begin
  perform public.palma_create_client_matter((select v from fixture where k='w'),'Case','',gen_random_uuid());
  raise exception 'invalid intake accepted';
 exception when invalid_parameter_value then null; end;
 if (select count(*) from public.matters)<>1 then raise exception 'partial matter'; end if;
end $$;
reset role;
insert into public.memberships(workspace_id,user_id,role) values((select v from fixture where k='w'),'10000000-0000-0000-0000-000000000012','admin');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000012',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000012","session_id":"90000000-0000-0000-0000-000000000012"}',true);
do $$ begin
 if exists(select client_name from public.matter_intakes) then raise exception 'nonparticipant admin leaked client'; end if;
end $$;
reset role;
insert into palma_private.matter_denials(workspace_id,matter_id,user_id)
 values((select v from fixture where k='w'),(select v from fixture where k='m'),'10000000-0000-0000-0000-000000000011');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000011',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000011","session_id":"90000000-0000-0000-0000-000000000011"}',true);
do $$ begin
 if exists(select client_name from public.matter_intakes) then raise exception 'denial bypass'; end if;
 begin
  perform public.palma_create_client_matter((select v from fixture where k='w'),'Case','Client fixture','aa000000-0000-4000-8000-000000000001');
  raise exception 'replay bypassed denial';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
delete from auth.sessions where id='90000000-0000-0000-0000-000000000011';
set local role authenticated;
do $$ begin
 begin
  perform public.palma_create_client_matter((select v from fixture where k='w'),'New case','Client fixture',gen_random_uuid());
  raise exception 'expired session write accepted';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
