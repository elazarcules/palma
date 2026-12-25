-- Run only against disposable LOCAL database as postgres; rollback all synthetic data.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('10000000-0000-0000-0000-000000000001','alice@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000002','bob@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000003','guest@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000004','unconfirmed@example.invalid',null,'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',now(),now()),
 ('90000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002',now(),now()),
 ('90000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000003',now(),now()),
 ('90000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000004',now(),now());
-- Test-only trusted verifier stand-in; created and rolled back with synthetic fixtures.
-- Never deploy this function. Real WebAuthn verification is tested separately.
create function public.palma_test_invite(w uuid,r uuid,e text,a text,d integer default 7)
returns table(grant_id uuid,invitation_token text)
language plpgsql security definer set search_path='' as $fixture$
declare s uuid:=gen_random_uuid(); p uuid;
begin
 insert into auth.sessions(id,user_id,created_at,updated_at) values(s,auth.uid(),now(),now());
 perform set_config('request.jwt.claims',jsonb_build_object('sub',auth.uid(),'session_id',s)::text,true);
 p:=public.palma_issue_share_proof(auth.uid(),s,gen_random_uuid(),w,r,e,a,d);
 insert into palma_private.credentials(id,user_id,public_key,counter)
 values('fixture-'||auth.uid()::text,auth.uid(),decode('01','hex'),0) on conflict(id) do nothing;
 update palma_private.share_proofs set credential_id='fixture-'||auth.uid()::text where id=p;
 return query select * from public.palma_invite_object_verified(w,r,e,a,d,p);
end $fixture$;
revoke all on function public.palma_test_invite(uuid,uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.palma_test_invite(uuid,uuid,text,text,integer) to authenticated;
create temp table fixture(k text primary key,v text not null);
grant select,insert on fixture to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000001","session_id":"90000000-0000-0000-0000-000000000001"}',true);
insert into fixture values('personal',public.palma_bootstrap_personal()::text);
do $$ begin
 if public.palma_bootstrap_personal()::text<>(select v from fixture where k='personal') then raise exception 'bootstrap not idempotent'; end if;
end $$;
insert into fixture values('firm',public.palma_create_workspace('Synthetic firm','firm')::text);
insert into fixture select 'matter',public.palma_create_matter(v::uuid,'Synthetic confidential matter')::text from fixture where k='firm';
insert into fixture values('doc',public.palma_create_resource((select v::uuid from fixture where k='firm'),(select v::uuid from fixture where k='matter'),'document','Shared metadata')::text);
insert into fixture values('sibling',public.palma_create_resource((select v::uuid from fixture where k='firm'),(select v::uuid from fixture where k='matter'),'document','Private sibling')::text);
insert into fixture values('task',public.palma_create_resource((select v::uuid from fixture where k='firm'),(select v::uuid from fixture where k='matter'),'task','Synthetic review','10000000-0000-0000-0000-000000000001')::text);
insert into fixture
 select 'docgrant',grant_id::text from public.palma_test_invite((select v::uuid from fixture where k='firm'),(select v::uuid from fixture where k='doc'),'guest@example.invalid','read') ;
-- Retrieve a second invitation's token and ID atomically through one RPC call.
with g as materialized (select * from public.palma_test_invite((select v::uuid from fixture where k='firm'),(select v::uuid from fixture where k='task'),'guest@example.invalid','complete'))
insert into fixture select 'taskgrant',grant_id::text from g union all select 'tasktoken',invitation_token from g;
with g as materialized (select * from public.palma_test_invite((select v::uuid from fixture where k='firm'),(select v::uuid from fixture where k='doc'),'guest@example.invalid','read'))
insert into fixture select 'readgrant',grant_id::text from g union all select 'readtoken',invitation_token from g;

-- Directory access follows the distinct workspace and matter scopes.
do $$ begin
 if (select count(*) from public.palma_team_page((select v::uuid from fixture where k='firm')))<>1 then raise exception 'Owner directory mismatch'; end if;
 if (select count(*) from public.palma_matter_people_page((select v::uuid from fixture where k='firm'),(select v::uuid from fixture where k='matter')))<>1 then raise exception 'Participant directory mismatch'; end if;
end $$;
-- Alice can see her own matter and three resources. No direct writes.
do $$ begin
 if (select count(*) from public.resources)<>3 then raise exception 'owner resource read failed'; end if;
 begin
  update public.resources set title='forbidden';
  raise exception 'direct update allowed';
 exception when insufficient_privilege then null;
 end;
end $$;

-- Bob is an admin in the firm but not a participant.
reset role;
insert into public.memberships(workspace_id,user_id,role) values((select v::uuid from fixture where k='firm'),'10000000-0000-0000-0000-000000000002','admin');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000002","session_id":"90000000-0000-0000-0000-000000000002"}',true);
do $$ begin
 if (select count(*) from public.matters)<>0 or (select count(*) from public.resources)<>0 then raise exception 'admin bypass'; end if;
 begin
  perform public.palma_accept_invite((select v from fixture where k='readtoken'));
  raise exception 'wrong recipient accepted';
 exception when insufficient_privilege then null; end;
end $$;
do $$ begin
 if (select count(*) from public.palma_team_page((select v::uuid from fixture where k='firm')))<>2 then raise exception 'Admin directory mismatch'; end if;
 begin
  perform public.palma_matter_people_page((select v::uuid from fixture where k='firm'),(select v::uuid from fixture where k='matter'));
  raise exception 'Admin obtained restricted participant directory';
 exception when insufficient_privilege then null; end;
end $$;
insert into fixture values('bobpersonal',public.palma_bootstrap_personal()::text);
do $$ begin
 if exists(select 1 from public.workspaces where id=(select v::uuid from fixture where k='personal')) then raise exception 'cross workspace leak'; end if;
 begin
  perform public.palma_create_resource((select v::uuid from fixture where k='bobpersonal'),(select v::uuid from fixture where k='matter'),'document','wrong context');
  raise exception 'cross-workspace create allowed';
 exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000003","session_id":"90000000-0000-0000-0000-000000000003"}',true);
do $$ begin
 if exists(select 1 from public.resources) then raise exception 'pending grant leaked'; end if;
 perform public.palma_accept_invite((select v from fixture where k='readtoken'));
 if (select count(*) from public.resources)<>1 then raise exception 'object grant scope'; end if;
 if exists(select 1 from public.matters) or exists(select 1 from public.workspaces) then raise exception 'parent scope leaked'; end if;
 begin
  perform public.palma_team_page((select v::uuid from fixture where k='firm'));
  raise exception 'Guest obtained team directory';
 exception when insufficient_privilege then null; end;
 begin
  perform public.palma_matter_people_page((select v::uuid from fixture where k='firm'),(select v::uuid from fixture where k='matter'));
  raise exception 'Guest obtained participant directory';
 exception when insufficient_privilege then null; end;
 begin
  perform public.palma_accept_invite((select v from fixture where k='readtoken'));
  raise exception 'token reused';
 exception when insufficient_privilege then null; end;
 begin
  perform public.palma_test_invite((select v::uuid from fixture where k='firm'),(select v::uuid from fixture where k='doc'),'bob@example.invalid','read');
  raise exception 'guest reshare allowed';
 exception when insufficient_privilege then null; end;
 perform public.palma_accept_invite((select v from fixture where k='tasktoken'));
 if not public.palma_complete_task((select v::uuid from fixture where k='firm'),(select v::uuid from fixture where k='task')) then raise exception 'completion failed'; end if;
 if public.palma_complete_task((select v::uuid from fixture where k='firm'),(select v::uuid from fixture where k='task')) then raise exception 'duplicate completion'; end if;
end $$;

-- Explicit denial overrides active grant.
reset role;
insert into palma_private.resource_denials values((select v::uuid from fixture where k='firm'),(select v::uuid from fixture where k='doc'),'10000000-0000-0000-0000-000000000003');
set local role authenticated;
do $$ begin
 if exists(select 1 from public.resources where id=(select v::uuid from fixture where k='doc')) then raise exception 'deny did not override grant'; end if;
end $$;
reset role;
delete from palma_private.resource_denials;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000001","session_id":"90000000-0000-0000-0000-000000000001"}',true);
select public.palma_revoke_grant((select v::uuid from fixture where k='readgrant'));
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000003","session_id":"90000000-0000-0000-0000-000000000003"}',true);
do $$ begin
 if exists(select 1 from public.resources where id=(select v::uuid from fixture where k='doc')) then raise exception 'revoked grant leaked'; end if;
end $$;
reset role;
update palma_private.object_grants set expires_at=now()-interval '1 second' where id=(select v::uuid from fixture where k='taskgrant');
set local role authenticated;
do $$ begin
 if exists(select 1 from public.resources) then raise exception 'expired grant leaked'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000004',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000004","session_id":"90000000-0000-0000-0000-000000000004"}',true);
do $$ begin
 begin
  perform public.palma_bootstrap_personal();
  raise exception 'unconfirmed user bootstrapped';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from palma_private.audit_events where action='task.completed')<>1 then raise exception 'duplicate or missing audit'; end if;
 if (select count(*) from palma_private.outbox where action='task.completed')<>1 then raise exception 'duplicate or missing outbox'; end if;
end $$;
set local role anon;
do $$ begin
 begin
  perform public.palma_bootstrap_personal();
  raise exception 'anonymous execution allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
\echo 'Palma RLS assertions passed'
