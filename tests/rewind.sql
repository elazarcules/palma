-- Disposable local fixtures only, rollback.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('10000000-0000-0000-0000-000000000001','rewind-a@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000002','rewind-b@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',now(),now()),
 ('90000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002',now(),now());
create temp table fx(k text primary key,v uuid not null);
grant select,insert on fx to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000001","session_id":"90000000-0000-0000-0000-000000000001"}',true);
insert into fx values('w',public.palma_bootstrap_personal());
insert into fx values('m',public.palma_create_matter((select v from fx where k='w'),'Synthetic'));
insert into fx values('t',public.palma_create_resource((select v from fx where k='w'),(select v from fx where k='m'),'task','Task','10000000-0000-0000-0000-000000000001'));
insert into fx values('doc',public.palma_create_resource((select v from fx where k='w'),(select v from fx where k='m'),'document','Document'));
insert into fx values('a',gen_random_uuid()),('b',gen_random_uuid()),('c',gen_random_uuid());
do $$
declare w uuid:=(select v from fx where k='w'); t uuid:=(select v from fx where k='t');
 a uuid:=(select v from fx where k='a'); b uuid:=(select v from fx where k='b'); c uuid:=(select v from fx where k='c'); j jsonb;
begin
 j:=public.palma_task_action(w,t,a,'complete',0);
 if j->>'state'<>'committed' or (j->>'revision')::int<>1 then raise exception 'complete failed'; end if;
 j:=public.palma_task_action(w,t,a,'complete',0);
 if j->>'replayed'<>'true' then raise exception 'not idempotent'; end if;
 begin perform public.palma_task_action(w,t,a,'undo',1,a); raise exception 'mismatched replay allowed'; exception when invalid_parameter_value then null; end;
 j:=public.palma_task_action(w,t,b,'undo',1,a);
 if j->>'status'<>'open' or (j->>'revision')::int<>2 then raise exception 'undo failed'; end if;
 j:=public.palma_task_action(w,t,c,'redo',2,b);
 if j->>'status'<>'completed' or (j->>'revision')::int<>3 then raise exception 'redo failed'; end if;
 if public.palma_task_action(w,t,gen_random_uuid(),'undo',1,a)->>'state'<>'conflict' then raise exception 'stale inverse allowed'; end if;
 if jsonb_array_length(public.palma_task_history(w))<>3 then raise exception 'history count'; end if;
 begin perform public.palma_task_action(w,(select v from fx where k='doc'),gen_random_uuid(),'complete',0); raise exception 'document action allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Simulate a later trusted update: all resource updates advance the revision.
update public.resources set title='later edit' where id=(select v from fx where k='t');
set local role authenticated;
do $$ begin
 if public.palma_task_action((select v from fx where k='w'),(select v from fx where k='t'),gen_random_uuid(),'undo',3,(select v from fx where k='c'))->>'state'<>'conflict' then raise exception 'later update overwritten'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000002","session_id":"90000000-0000-0000-0000-000000000002"}',true);
do $$ begin
 begin perform public.palma_task_action((select v from fx where k='w'),(select v from fx where k='t'),gen_random_uuid(),'undo',4,(select v from fx where k='c')); raise exception 'cross actor mutation'; exception when insufficient_privilege then null; end;
 begin perform public.palma_task_history((select v from fx where k='w')); raise exception 'cross actor history'; exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.memberships set active=false where workspace_id=(select v from fx where k='w');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000001","session_id":"90000000-0000-0000-0000-000000000001"}',true);
do $$ begin
 begin perform public.palma_task_action((select v from fx where k='w'),(select v from fx where k='t'),(select v from fx where k='a'),'complete',0); raise exception 'revoked actor replay'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from palma_private.task_actions)<>3 then raise exception 'journal duplicate'; end if;
 if (select count(*) from palma_private.audit_events where action in ('task.completed','task.completion_undone','task.completion_redone'))<>3 then raise exception 'audit mismatch'; end if;
end $$;
set local role anon;
do $$ begin
 begin perform public.palma_task_history((select v from fx where k='w')); raise exception 'anonymous history'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
\echo 'Task rewind assertions passed'
