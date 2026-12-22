-- PT-B.1: local authoritative unassigned professional activity; no payroll, billing or native host.
create table palma_private.time_cursor (
 actor uuid primary key references auth.users(id),
 revision bigint not null default 0 check(revision>=0)
);
create table palma_private.time_sessions (
 id uuid primary key default gen_random_uuid(),
 actor uuid not null,
 workspace_id uuid not null,
 state text not null check(state in ('running','paused','stopped')),
 accumulated_ms bigint not null default 0 check(accumulated_ms>=0),
 anchor timestamptz,
 started_at timestamptz not null,
 updated_at timestamptz not null,
 stopped_at timestamptz,
 foreign key(workspace_id,actor) references public.memberships(workspace_id,user_id),
 check((state='running')=(anchor is not null)),
 check((state='stopped')=(stopped_at is not null)),
 check(updated_at>=started_at)
);
create unique index time_single_open on palma_private.time_sessions(actor) where state<>'stopped';
create table palma_private.time_operations (
 actor uuid not null references auth.users(id),
 operation_id uuid not null,
 workspace_id uuid not null,
 session_id uuid not null references palma_private.time_sessions(id),
 command text not null check(command in ('start','pause','resume','finish')),
 expected_revision bigint not null check(expected_revision>=0),
 result jsonb not null,
 occurred_at timestamptz not null,
 primary key(actor,operation_id)
);
alter table palma_private.time_cursor enable row level security;
alter table palma_private.time_sessions enable row level security;
alter table palma_private.time_operations enable row level security;
revoke all on palma_private.time_cursor,palma_private.time_sessions,palma_private.time_operations from public,anon,authenticated;

-- Generic actor-owned projection. Scope mismatch never returns the other scope or its session.
create function public.palma_time_snapshot(p_workspace uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); v bigint; s palma_private.time_sessions%rowtype; t timestamptz;
begin
 if u is null or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('palma.time.v1:'||u::text,0));
 if palma_private.actor() is distinct from u or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 select revision into v from palma_private.time_cursor where actor=u;
 select * into s from palma_private.time_sessions where actor=u and state<>'stopped';
 t:=clock_timestamp();
 if s.id is null then return jsonb_build_object('state','idle','revision',coalesce(v,0),'server_now',t); end if;
 if s.workspace_id<>p_workspace then return jsonb_build_object('state','blocked','revision',v,'server_now',t); end if;
 if t<s.updated_at then return jsonb_build_object('state','unavailable','revision',v,'server_now',t); end if;
 return jsonb_build_object('state',s.state,'revision',v,'session',s.id,'accumulated_ms',s.accumulated_ms,'anchor',s.anchor,'server_now',t);
end $$;

-- Actor-wide serialization; expected revision also guards a stale idle/start intent.
-- A repeated operation returns its original receipt, never a new transition.
create function public.palma_time_command(p_workspace uuid,p_session uuid,p_operation uuid,p_command text,p_expected_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); v bigint; s palma_private.time_sessions%rowtype; prior palma_private.time_operations%rowtype;
 t timestamptz; result jsonb; delta bigint:=0;
begin
 if u is null or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_operation is null or p_expected_revision is null or p_expected_revision<0 or p_command is null
 or p_command not in ('start','pause','resume','finish') or ((p_command='start') is distinct from (p_session is null))
 then raise exception 'Invalid timer command' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('palma.time.v1:'||u::text,0));
 if palma_private.actor() is distinct from u or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 select * into prior from palma_private.time_operations where actor=u and operation_id=p_operation;
 if found then
  if prior.workspace_id<>p_workspace or prior.command<>p_command or prior.expected_revision<>p_expected_revision
   or (p_command<>'start' and prior.session_id<>p_session) then raise exception 'Operation mismatch' using errcode='22023'; end if;
  return prior.result||jsonb_build_object('replayed',true);
 end if;
 insert into palma_private.time_cursor(actor) values(u) on conflict do nothing;
 select revision into v from palma_private.time_cursor where actor=u;
 if v<>p_expected_revision then return jsonb_build_object('status','conflict'); end if;
 select * into s from palma_private.time_sessions where actor=u and state<>'stopped';
 t:=clock_timestamp();
 if p_command='start' then
  if s.id is not null then return jsonb_build_object('status','conflict'); end if;
  insert into palma_private.time_sessions(actor,workspace_id,state,anchor,started_at,updated_at)
   values(u,p_workspace,'running',t,t,t) returning * into s;
 else
  if s.id is null or s.workspace_id<>p_workspace or s.id<>p_session then return jsonb_build_object('status','conflict'); end if;
  if t<s.updated_at then return jsonb_build_object('status','clock_unavailable'); end if;
  if (p_command='pause' and s.state<>'running') or (p_command='resume' and s.state<>'paused') then
   return jsonb_build_object('status','conflict');
  end if;
  if s.state='running' then delta:=floor(extract(epoch from (t-s.anchor))*1000)::bigint; end if;
  update palma_private.time_sessions set
   state=case p_command when 'pause' then 'paused' when 'resume' then 'running' else 'stopped' end,
   accumulated_ms=s.accumulated_ms+delta,
   anchor=case when p_command='resume' then t else null end,
   stopped_at=case when p_command='finish' then t else null end,updated_at=t
   where id=s.id returning * into s;
 end if;
 update palma_private.time_cursor set revision=v+1 where actor=u returning revision into v;
 -- The closed positive-duration session IS the immutable draft source. No money or second copy.
 result:=jsonb_build_object('status','committed','operation',p_operation,'session',s.id,'revision',v,
  'state',s.state,'accumulated_ms',s.accumulated_ms,'anchor',s.anchor,'server_now',t,
  'draft',case when s.state='stopped' and s.accumulated_ms>0 then s.id else null end,'replayed',false);
 insert into palma_private.time_operations(actor,operation_id,workspace_id,session_id,command,expected_revision,result,occurred_at)
  values(u,p_operation,p_workspace,s.id,p_command,p_expected_revision,result,t);
 return result;
end $$;

create function public.palma_time_drafts(p_workspace uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); result jsonb;
begin
 if u is null or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 select coalesce(jsonb_agg(to_jsonb(d) order by d.stopped_at desc,d.id),'[]'::jsonb) into result from
 (select id,accumulated_ms as raw_ms,started_at,stopped_at,'draft'::text as state from palma_private.time_sessions
 where actor=u and workspace_id=p_workspace and state='stopped' and accumulated_ms>0 order by stopped_at desc,id limit 50) d;
 return result;
end $$;
revoke all on function public.palma_time_snapshot(uuid),public.palma_time_command(uuid,uuid,uuid,text,bigint),public.palma_time_drafts(uuid) from public,anon,authenticated;
grant execute on function public.palma_time_snapshot(uuid),public.palma_time_command(uuid,uuid,uuid,text,bigint),public.palma_time_drafts(uuid) to authenticated;
