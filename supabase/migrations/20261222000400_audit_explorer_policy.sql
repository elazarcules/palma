-- Audit Explorer: bounded filtered server read and separate audit-access record.
-- IDs are opaque stable projection identifiers; no raw resource IDs in output.
create table palma_private.audit_access_events(
 id bigint generated always as identity primary key,
 workspace_id uuid not null,matter_id uuid not null,
 actor uuid not null references auth.users(id),session_id uuid not null,
 category text not null check(category in ('all','capture','export','tasks','resources')),
 returned_count int not null check(returned_count between 0 and 50),
 received_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,matter_id) references public.matters(workspace_id,id)
);
alter table palma_private.audit_access_events enable row level security;
revoke all on palma_private.audit_access_events from public,anon,authenticated,service_role;
create index audit_access_actor_idx on palma_private.audit_access_events(actor,received_at);
create index core_audit_case_lookup_idx on palma_private.audit_events(workspace_id,object_id,created_at desc);

create function public.palma_explore_case_activity(p_workspace uuid,p_matter uuid,p_category text default 'all',
 p_before timestamptz default null,p_before_id text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); reviewer boolean; result jsonb; n int; next_cursor jsonb;
begin
 if u is null or not palma_private.is_participant(p_workspace,p_matter) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_category is null or p_category not in ('all','capture','export','tasks','resources')
 or (p_before is null)<>(p_before_id is null)
 or (p_before_id is not null and (length(p_before_id)>64 or p_before_id !~ '^(capture:[0-9a-f-]{36}|core:[0-9]{1,20})$'))
 then raise exception 'Invalid audit filter or cursor' using errcode='22023'; end if;
 select exists(select 1 from palma_private.professional_auditors a where a.workspace_id=p_workspace and a.matter_id=p_matter and a.user_id=u) into reviewer;
 -- A page read is a privacy-sensitive action, not a productivity measure.
 perform pg_advisory_xact_lock(hashtextextended(u::text,320));
 if (select count(*) from palma_private.audit_access_events a where a.actor=u and a.received_at>clock_timestamp()-interval '1 minute')>=120
 then raise exception 'Audit read rate limit' using errcode='22023'; end if;
 with candidates as (
  select 'capture:'||e.id::text id,e.actor,e.kind,e.source,e.received_at,e.content_sha256,
   case when e.kind='capture.reported' then 'capture' else 'export' end category
  from palma_private.professional_events e where e.workspace_id=p_workspace and e.matter_id=p_matter and (reviewer or e.actor=u)
  union all
  select 'core:'||a.id::text,a.actor,a.action,'server',a.created_at,null::text,
   case when a.action='resource.created' then 'resources' else 'tasks' end
  from palma_private.audit_events a join public.resources r on r.workspace_id=a.workspace_id and r.id=a.object_id
  where a.workspace_id=p_workspace and r.matter_id=p_matter and (reviewer or a.actor=u)
  and a.action in ('resource.created','task.completed','task.completion_undone','task.completion_redone')
  and palma_private.can_resource(p_workspace,r.id,'read')
 ), page as (
  select * from candidates q where (p_category='all' or q.category=p_category)
  and (p_before is null or (q.received_at,q.id)<(p_before,p_before_id))
  order by q.received_at desc,q.id desc limit 51
 )
 select coalesce(jsonb_agg(to_jsonb(page) order by received_at desc,id desc),'[]'::jsonb) into result from page;
 n:=jsonb_array_length(result);
 if n>50 then
  next_cursor:=jsonb_build_object('at',result->49->'received_at','id',result->49->'id');
  result:=result-50;n:=50;
 end if;
 insert into palma_private.audit_access_events(workspace_id,matter_id,actor,session_id,category,returned_count)
 values(p_workspace,p_matter,u,(auth.jwt()->>'session_id')::uuid,p_category,n);
 return jsonb_build_object('items',result,'next',next_cursor);
end $$;
revoke all on function public.palma_explore_case_activity(uuid,uuid,text,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.palma_explore_case_activity(uuid,uuid,text,timestamptz,text) to authenticated;

-- Office governance is deliberately operator-controlled at this stage.
-- Default denies a screenshot exception until independently authorized.
-- A grant means policy permission, NOT verified OS protection state.
create table palma_private.capture_office_policy(
 workspace_id uuid primary key references public.workspaces(id),
 allow_exception boolean not null, revision bigint not null check(revision>0),
 updated_at timestamptz not null default clock_timestamp()
);
create table palma_private.capture_exceptions(
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id),
 actor uuid not null references auth.users(id),session_id uuid not null,
 policy_revision bigint not null,
 requested_at timestamptz not null default clock_timestamp(),
 confirm_before timestamptz not null,
 confirmed_at timestamptz,expires_at timestamptz,revoked_at timestamptz,
 check((confirmed_at is null)=(expires_at is null))
);
create index capture_exception_actor_idx on palma_private.capture_exceptions(actor,requested_at);
create table palma_private.capture_policy_events(
 id bigint generated always as identity primary key,
 workspace_id uuid not null references public.workspaces(id),
 actor uuid references auth.users(id),session_id uuid,
 exception_id uuid references palma_private.capture_exceptions(id),
 kind text not null check(kind in ('office.policy.changed','exception.requested','exception.authorized','exception.revoked')),
 policy_revision bigint not null,allow_exception boolean,review_ref text,
 received_at timestamptz not null default clock_timestamp()
);
do $$ declare t text; begin
 foreach t in array array['capture_office_policy','capture_exceptions','capture_policy_events'] loop
 execute format('alter table palma_private.%I enable row level security',t);
 execute format('revoke all on palma_private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;

-- Only a separately authorized DB operator may configure this reference policy.
-- No public or service role grant; external dual review/IAM not implemented.
create function palma_private.set_capture_office_policy(p_workspace uuid,p_allow boolean,p_review_ref text)
returns bigint language plpgsql security definer set search_path='' as $$
declare r bigint;
begin
 if p_allow is null or p_review_ref is null or length(btrim(p_review_ref)) not between 1 and 200 then raise exception 'Invalid review' using errcode='22023'; end if;
 insert into palma_private.capture_office_policy(workspace_id,allow_exception,revision) values(p_workspace,p_allow,1)
 on conflict(workspace_id) do update set allow_exception=excluded.allow_exception,revision=capture_office_policy.revision+1,updated_at=clock_timestamp()
 returning revision into r;
 insert into palma_private.capture_policy_events(workspace_id,kind,policy_revision,allow_exception,review_ref)
 values(p_workspace,'office.policy.changed',r,p_allow,p_review_ref);
 return r;
end $$;
revoke all on function palma_private.set_capture_office_policy(uuid,boolean,text) from public,anon,authenticated,service_role;

create function public.palma_capture_policy(p_workspace uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); s uuid; p palma_private.capture_office_policy%rowtype; x palma_private.capture_exceptions%rowtype;
begin
 if u is null or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 s:=(auth.jwt()->>'session_id')::uuid;
 select * into p from palma_private.capture_office_policy where workspace_id=p_workspace;
 if p.allow_exception is true then
 select * into x from palma_private.capture_exceptions e where e.workspace_id=p_workspace and e.actor=u and e.session_id=s
 and e.policy_revision=p.revision and e.confirmed_at is not null and e.revoked_at is null and e.expires_at>statement_timestamp()
 order by e.confirmed_at desc,e.id desc limit 1;
 end if;
 return jsonb_build_object('allow_exception',coalesce(p.allow_exception,false),'revision',coalesce(p.revision,0),
 'authorized_until',x.expires_at,'exception_id',x.id,'os_state','unknown');
end $$;

create function public.palma_request_capture_exception(p_workspace uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); s uuid; p palma_private.capture_office_policy%rowtype; r uuid;
begin
 if u is null or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 select * into p from palma_private.capture_office_policy where workspace_id=p_workspace for share;
 if not found or p.allow_exception is not true then raise exception 'Office policy denies exception' using errcode='42501'; end if;
 s:=(auth.jwt()->>'session_id')::uuid;
 perform pg_advisory_xact_lock(hashtextextended(u::text,321));
 if (select count(*) from palma_private.capture_exceptions e where e.actor=u and e.requested_at>clock_timestamp()-interval '1 minute')>=10 then raise exception 'Rate limit' using errcode='22023'; end if;
 insert into palma_private.capture_exceptions(workspace_id,actor,session_id,policy_revision,confirm_before)
 values(p_workspace,u,s,p.revision,clock_timestamp()+interval '60 seconds') returning id into r;
 insert into palma_private.capture_policy_events(workspace_id,actor,session_id,exception_id,kind,policy_revision)
 values(p_workspace,u,s,r,'exception.requested',p.revision);
 return r;
end $$;

create function public.palma_confirm_capture_exception(p_workspace uuid,p_exception uuid)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); s uuid; p palma_private.capture_office_policy%rowtype; x palma_private.capture_exceptions%rowtype; t timestamptz:=clock_timestamp();
begin
 if u is null or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 s:=(auth.jwt()->>'session_id')::uuid;
 select * into p from palma_private.capture_office_policy where workspace_id=p_workspace for share;
 if not found or p.allow_exception is not true then raise exception 'Office policy denies exception' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,321));
 select * into x from palma_private.capture_exceptions where id=p_exception for update;
 if not found or x.workspace_id is distinct from p_workspace or x.actor is distinct from u or x.session_id is distinct from s
 or x.policy_revision is distinct from p.revision or x.confirmed_at is not null or x.revoked_at is not null or x.confirm_before<=clock_timestamp()
 then raise exception 'Confirmation unavailable' using errcode='42501'; end if;
 t:=clock_timestamp();
 update palma_private.capture_exceptions set confirmed_at=t,expires_at=t+interval '15 minutes' where id=x.id;
 insert into palma_private.capture_policy_events(workspace_id,actor,session_id,exception_id,kind,policy_revision)
 values(p_workspace,u,s,x.id,'exception.authorized',p.revision);
 return t+interval '15 minutes';
end $$;

-- One action restores requested protection; invalidate all pending/active
-- grants for this actor/session/workspace, including previous revisions.
create function public.palma_revoke_capture_exception(p_workspace uuid)
returns int language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); s uuid; x record; n int:=0;
begin
 if u is null or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 s:=(auth.jwt()->>'session_id')::uuid;
 perform pg_advisory_xact_lock(hashtextextended(u::text,321));
 for x in update palma_private.capture_exceptions e set revoked_at=clock_timestamp()
 where e.workspace_id=p_workspace and e.actor=u and e.session_id=s and e.revoked_at is null
 and (e.expires_at>clock_timestamp() or (e.confirmed_at is null and e.confirm_before>clock_timestamp()))
 returning e.id,e.policy_revision loop
 insert into palma_private.capture_policy_events(workspace_id,actor,session_id,exception_id,kind,policy_revision)
 values(p_workspace,u,s,x.id,'exception.revoked',x.policy_revision);n:=n+1;
 end loop;
 return n;
end $$;
revoke all on function public.palma_capture_policy(uuid),public.palma_request_capture_exception(uuid),public.palma_confirm_capture_exception(uuid,uuid),public.palma_revoke_capture_exception(uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_capture_policy(uuid),public.palma_request_capture_exception(uuid),public.palma_confirm_capture_exception(uuid,uuid),public.palma_revoke_capture_exception(uuid) to authenticated;
