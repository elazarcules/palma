-- Disposable synthetic workload. Compare candidate policies with existing scalar authorization.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('a1000000-0000-0000-0000-000000000001','scope-owner@example.invalid',now(),'authenticated','authenticated'),
 ('a1000000-0000-0000-0000-000000000002','scope-admin@example.invalid',now(),'authenticated','authenticated'),
 ('a1000000-0000-0000-0000-000000000003','scope-guest@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at)
 select ('a9000000-0000-0000-0000-00000000000'||n)::uuid,('a1000000-0000-0000-0000-00000000000'||n)::uuid,now(),now() from generate_series(1,3)n;
insert into public.workspaces(id,name,kind) values
 ('a2000000-0000-0000-0000-000000000001','Synthetic scale','firm'),
 ('a2000000-0000-0000-0000-000000000002','Other firm','firm');
insert into public.memberships(workspace_id,user_id,role) values
 ('a2000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000001','owner'),
 ('a2000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000002','admin'),
 ('a2000000-0000-0000-0000-000000000002','a1000000-0000-0000-0000-000000000002','owner');
insert into public.matters(id,workspace_id,title)
 select gen_random_uuid(),'a2000000-0000-0000-0000-000000000001','Fixture matter '||n from generate_series(1,2000)n;
insert into public.matters(id,workspace_id,title) values ('a3000000-0000-0000-0000-000000000001','a2000000-0000-0000-0000-000000000002','Foreign fixture matter');
insert into public.matter_participants(workspace_id,matter_id,user_id)
 select workspace_id,id,'a1000000-0000-0000-0000-000000000001' from public.matters where workspace_id='a2000000-0000-0000-0000-000000000001';
insert into public.resources(workspace_id,matter_id,kind,title)
 select m.workspace_id,m.id,case when n=1 then 'document' else 'task' end,'Fixture resource '||n
 from public.matters m cross join generate_series(1,10)n where m.workspace_id='a2000000-0000-0000-0000-000000000001';
insert into public.resources(workspace_id,matter_id,kind,title) values
 ('a2000000-0000-0000-0000-000000000002','a3000000-0000-0000-0000-000000000001','document','Foreign fixture resource');
create temp table sample as select * from public.resources where workspace_id='a2000000-0000-0000-0000-000000000001' and kind='document' order by id limit 3;
grant select on sample to authenticated;
insert into public.document_versions(workspace_id,document_id,version_no,uploader_id,object_path,mime_type,expected_bytes,upload_expires_at)
 select workspace_id,id,1,'a1000000-0000-0000-0000-000000000001','scope-fixture/'||id,'application/pdf',1,now()+interval '1 hour' from sample;
insert into palma_private.object_grants(workspace_id,resource_id,grantor,recipient_email,recipient_id,action,expires_at,state)
 select workspace_id,id,'a1000000-0000-0000-0000-000000000001','scope-guest@example.invalid','a1000000-0000-0000-0000-000000000003','read',now()+interval '1 day','active' from sample;
insert into palma_private.resource_denials(workspace_id,resource_id,user_id)
 select workspace_id,id,'a1000000-0000-0000-0000-000000000003' from sample order by id limit 1;
insert into palma_private.matter_denials(workspace_id,matter_id,user_id)
 select workspace_id,matter_id,'a1000000-0000-0000-0000-000000000001' from sample order by id limit 1;
analyze public.matters;
analyze public.resources;
analyze public.matter_participants;
-- Compare complete visible sets against the pre-existing scalar helpers as trusted fixture owner.
create temp table expected(actor uuid,kind text,id uuid);
grant select on expected to authenticated;
do $$
declare n int; a uuid;
begin
 for n in 1..3 loop
  a:=('a1000000-0000-0000-0000-00000000000'||n)::uuid;
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'session_id','a9000000-0000-0000-0000-00000000000'||n)::text,true);
  insert into expected select a,'matter',id from public.matters where palma_private.is_participant(workspace_id,id);
  insert into expected select a,'resource',id from public.resources where palma_private.can_resource(workspace_id,id,'read');
  insert into expected select a,'version',id from public.document_versions where palma_private.can_read_document_bytes(workspace_id,document_id);
 end loop;
end $$;
set local role authenticated;
do $$
declare n int; a uuid;
begin
 for n in 1..3 loop
  a:=('a1000000-0000-0000-0000-00000000000'||n)::uuid;
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'session_id','a9000000-0000-0000-0000-00000000000'||n)::text,true);
  if exists(
   with actual as (select 'matter'::text kind,id from public.matters union all select 'resource',id from public.resources union all select 'version',id from public.document_versions),
   wanted as (select kind,id from expected where actor=a)
   (select * from actual except select * from wanted) union all (select * from wanted except select * from actual)
  ) then raise exception 'Scope mismatch for actor %',n; end if;
  if n<>1 and exists(select 1 from public.palma_search_workspace('a2000000-0000-0000-0000-000000000001','fixture')) then raise exception 'Search scope leaked'; end if;
 end loop;
end $$;
-- Session revocation and membership/denial transitions checked in same transaction,
-- but distinct statements to test absence of cross-statement cached authorization.
reset role;
update palma_private.object_grants set state='revoked' where recipient_id='a1000000-0000-0000-0000-000000000003';
set local role authenticated;
do $$ begin
 if exists(select 1 from public.resources) then raise exception 'Revocation leaked'; end if;
end $$;
select set_config('request.jwt.claim.sub','a1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"a1000000-0000-0000-0000-000000000001","session_id":"a9000000-0000-0000-0000-000000000001"}',true);
\echo 'Candidate DB timings; 200 ms target; not API/UI latency'
\timing on
explain (analyze,buffers) select id,title from public.resources where workspace_id='a2000000-0000-0000-0000-000000000001' order by created_at,id limit 100;
explain (analyze,buffers) select * from public.palma_search_workspace('a2000000-0000-0000-0000-000000000001','fixture');
\timing off
reset role;
update public.memberships set active=false where user_id='a1000000-0000-0000-0000-000000000001';
set local role authenticated;
do $$ begin
 if exists(select 1 from public.matters) or exists(select 1 from public.resources) or exists(select 1 from public.document_versions) then raise exception 'Inactive member leaked'; end if;
end $$;
reset role;
update public.memberships set active=true where user_id='a1000000-0000-0000-0000-000000000001';
insert into palma_private.blocked_sessions(session_id,actor,incident_ref) values ('a9000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000001','synthetic scope regression');
set local role authenticated;
do $$ begin
 if exists(select 1 from public.matters) or exists(select 1 from public.resources) or exists(select 1 from public.document_versions) then raise exception 'Blocked session leaked'; end if;
end $$;
reset role;
rollback;
