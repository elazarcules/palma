\set ON_ERROR_STOP on
begin;
do $$ begin
 if has_table_privilege('authenticated','palma_private.time_sessions','SELECT') or has_table_privilege('authenticated','palma_private.time_operations','INSERT') or has_table_privilege('authenticated','palma_private.time_cursor','UPDATE') then raise exception 'Direct time access'; end if;
 if has_function_privilege('anon','public.palma_time_snapshot(uuid)','EXECUTE') or has_function_privilege('anon','public.palma_time_command(uuid,uuid,uuid,text,bigint)','EXECUTE') or has_function_privilege('anon','public.palma_time_drafts(uuid)','EXECUTE') then raise exception 'Anonymous time access'; end if;
end $$;
insert into auth.users(id,email,email_confirmed_at,role,aud) values ('10000000-0000-0000-0000-000000000081','time-local@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values ('90000000-0000-0000-0000-000000000081','10000000-0000-0000-0000-000000000081',now(),now());
create temp table tf(k text primary key,v uuid not null);
grant select,insert on tf to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000081',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000081","session_id":"90000000-0000-0000-0000-000000000081"}',true);
insert into tf values('w',public.palma_bootstrap_personal()),('op',gen_random_uuid());
insert into tf select 'session',(public.palma_time_command((select v from tf where k='w'),null,(select v from tf where k='op'),'start',0)->>'session')::uuid;
reset role;
update public.memberships set active=false where workspace_id=(select v from tf where k='w');
set local role authenticated;
do $$ begin
 begin perform public.palma_time_snapshot((select v from tf where k='w'));raise exception 'revoked snapshot';exception when insufficient_privilege then null;end;
 begin perform public.palma_time_command((select v from tf where k='w'),null,(select v from tf where k='op'),'start',0);raise exception 'revoked replay';exception when insufficient_privilege then null;end;
 begin perform public.palma_time_command((select v from tf where k='w'),(select v from tf where k='session'),gen_random_uuid(),'finish',1);raise exception 'revoked command';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
