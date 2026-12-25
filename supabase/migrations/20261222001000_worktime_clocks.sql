-- PT-B.1: server-authoritative timer transitions. Disposable local test accounts only.
-- No payroll, charge creation, client sensing or legal-calendar mutation.
create table palma_private.worktime_clocks (
 workspace_id uuid not null, actor_id uuid not null,
 kind text not null check(kind in ('attendance','activity')),
 revision bigint not null default 0 check(revision>=0),
 state text not null default 'idle' check(state in ('idle','running','paused')),
 session_id uuid, matter_id uuid, started_at timestamptz, running_since timestamptz,
 elapsed_us bigint not null default 0 check(elapsed_us>=0),
 last_transition_at timestamptz,
 primary key(workspace_id,actor_id,kind),
 foreign key(workspace_id,actor_id) references public.memberships(workspace_id,user_id),
 foreign key(workspace_id,matter_id) references public.matters(workspace_id,id),
 check(kind='activity' or matter_id is null),
 check((state='idle' and session_id is null and matter_id is null and started_at is null and running_since is null and elapsed_us=0)
 or (state='running' and session_id is not null and started_at is not null and running_since is not null)
 or (state='paused' and session_id is not null and started_at is not null and running_since is null))
);
create unique index worktime_one_activity on palma_private.worktime_clocks(actor_id)
 where kind='activity' and state<>'idle';
create table palma_private.worktime_sessions (
 id uuid primary key, workspace_id uuid not null, actor_id uuid not null,
 kind text not null check(kind in ('attendance','activity')), matter_id uuid,
 started_at timestamptz not null, ended_at timestamptz not null,
 raw_us bigint not null check(raw_us>=0),
 service_date date not null, zone text not null check(zone='Asia/Jerusalem'),
 foreign key(workspace_id,actor_id) references public.memberships(workspace_id,user_id),
 foreign key(workspace_id,matter_id) references public.matters(workspace_id,id),
 check(ended_at>=started_at),check(kind='activity' or matter_id is null)
);
create index worktime_sessions_scope on palma_private.worktime_sessions(workspace_id,actor_id,ended_at desc,id);
create table palma_private.worktime_operations (
 workspace_id uuid not null, actor_id uuid not null, request_id uuid not null,
 kind text not null, command text not null, expected_revision bigint not null,
 matter_id uuid, response jsonb not null, created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,actor_id,request_id),
 foreign key(workspace_id,actor_id) references public.memberships(workspace_id,user_id)
);
alter table palma_private.worktime_clocks enable row level security;
alter table palma_private.worktime_sessions enable row level security;
alter table palma_private.worktime_operations enable row level security;
revoke all on palma_private.worktime_clocks,palma_private.worktime_sessions,palma_private.worktime_operations from public,anon,authenticated;

create function public.palma_worktime_state(p_workspace uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=palma_private.calendar_actor(p_workspace); result jsonb;
begin
 select jsonb_object_agg(k.kind,jsonb_build_object(
 'revision',coalesce(c.revision,0),'state',coalesce(c.state,'idle'),
 'session',c.session_id,'elapsed_us',coalesce(c.elapsed_us,0),
 'running_since',c.running_since,'started_at',c.started_at,
 'matter',case when c.matter_id is not null and palma_private.is_participant(p_workspace,c.matter_id) then c.matter_id else null end))
 into result from (values('attendance'),('activity')) k(kind)
 left join palma_private.worktime_clocks c on c.workspace_id=p_workspace and c.actor_id=u and c.kind=k.kind;
 return result||jsonb_build_object('server_at',statement_timestamp(),'other_activity',
 (exists(select 1 from palma_private.worktime_clocks c where c.actor_id=u and c.workspace_id<>p_workspace and c.kind='activity' and c.state<>'idle')
 or exists(select 1 from palma_private.time_sessions s where s.actor=u and s.state<>'stopped')));
end $$;

create function public.palma_worktime_command(p_workspace uuid,p_kind text,p_command text,p_expected_revision bigint,p_request uuid,p_matter uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.calendar_actor(p_workspace); c palma_private.worktime_clocks%rowtype;
 old palma_private.worktime_operations%rowtype; t timestamptz; result jsonb; finished uuid; total bigint;
begin
 if p_kind is null or p_kind not in ('attendance','activity') or p_command is null or p_command not in ('start','pause','resume','stop')
 or p_expected_revision is null or p_expected_revision<0 or p_request is null
 or (p_matter is not null and (p_kind<>'activity' or p_command<>'start'))
 then raise exception 'Invalid worktime command' using errcode='22023';end if;
 -- Actor-wide lock makes two-device activity starts atomic across workspaces.
 perform pg_advisory_xact_lock(hashtextextended('palma.time.v1:'||u::text,0));
 perform 1 from public.memberships m where m.workspace_id=p_workspace and m.user_id=u and m.active for share;
 if not found or palma_private.calendar_actor(p_workspace) is distinct from u then raise exception 'Access denied' using errcode='42501';end if;
 if p_matter is not null and not palma_private.is_participant(p_workspace,p_matter) then raise exception 'Access denied' using errcode='42501';end if;
 select * into old from palma_private.worktime_operations o where o.workspace_id=p_workspace and o.actor_id=u and o.request_id=p_request;
 if found then
  if old.kind<>p_kind or old.command<>p_command or old.expected_revision<>p_expected_revision or old.matter_id is distinct from p_matter
  then raise exception 'Request mismatch' using errcode='22023';end if;
  return old.response||jsonb_build_object('replayed',true);
 end if;
 insert into palma_private.worktime_clocks(workspace_id,actor_id,kind) values(p_workspace,u,p_kind) on conflict do nothing;
 select * into c from palma_private.worktime_clocks x where x.workspace_id=p_workspace and x.actor_id=u and x.kind=p_kind for update;
 if c.revision<>p_expected_revision then
  result:=jsonb_build_object('status','stale','revision',c.revision);
 elsif (p_command='start' and c.state<>'idle') or (p_command='pause' and c.state<>'running') or
  (p_command='resume' and c.state<>'paused') or (p_command='stop' and c.state='idle') then
  result:=jsonb_build_object('status','invalid_transition','revision',c.revision);
 elsif p_kind='activity' and p_command='start' and (exists(select 1 from palma_private.worktime_clocks x where x.actor_id=u and x.kind='activity' and x.state<>'idle')
 or exists(select 1 from palma_private.time_sessions s where s.actor=u and s.state<>'stopped')) then
  result:=jsonb_build_object('status','other_activity','revision',c.revision);
 else
  t:=clock_timestamp();
  if c.last_transition_at is not null and t<c.last_transition_at then
   raise exception 'Clock regression' using errcode='22023';end if;
  total:=c.elapsed_us+case when c.running_since is null then 0 else floor(extract(epoch from (t-c.running_since))*1000000)::bigint end;
  if p_command='start' then
   c.state:='running';c.session_id:=gen_random_uuid();c.started_at:=t;c.running_since:=t;c.elapsed_us:=0;c.matter_id:=p_matter;
  elsif p_command='pause' then
   c.state:='paused';c.running_since:=null;c.elapsed_us:=total;
  elsif p_command='resume' then
   c.state:='running';c.running_since:=t;
  else
   finished:=c.session_id;
   insert into palma_private.worktime_sessions(id,workspace_id,actor_id,kind,matter_id,started_at,ended_at,raw_us,service_date,zone)
   values(finished,p_workspace,u,p_kind,c.matter_id,c.started_at,t,total,(c.started_at at time zone 'Asia/Jerusalem')::date,'Asia/Jerusalem');
   c.state:='idle';c.session_id:=null;c.started_at:=null;c.running_since:=null;c.elapsed_us:=0;c.matter_id:=null;
  end if;
  update palma_private.worktime_clocks x set state=c.state,session_id=c.session_id,matter_id=c.matter_id,started_at=c.started_at,
   running_since=c.running_since,elapsed_us=c.elapsed_us,last_transition_at=t,revision=c.revision+1
   where x.workspace_id=p_workspace and x.actor_id=u and x.kind=p_kind;
  result:=jsonb_build_object('status','applied','revision',c.revision+1,'state',c.state,'session',coalesce(finished,c.session_id));
  perform palma_private.record_event(p_workspace,'worktime.'||p_kind||'.'||p_command,coalesce(finished,c.session_id));
 end if;
 -- Every outcome is immutable per operation ID; retry stale commands with a new explicit intent.
 insert into palma_private.worktime_operations(workspace_id,actor_id,request_id,kind,command,expected_revision,matter_id,response)
 values(p_workspace,u,p_request,p_kind,p_command,p_expected_revision,p_matter,result);
 return result||jsonb_build_object('replayed',false);
end $$;

create function public.palma_worktime_sessions(p_workspace uuid,p_from timestamptz,p_to timestamptz) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=palma_private.calendar_actor(p_workspace); result jsonb;
begin
 if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to) or p_to<=p_from or p_to-p_from>interval '31 days'
 then raise exception 'Invalid worktime range' using errcode='22023';end if;
 select jsonb_build_object('items',coalesce(jsonb_agg(to_jsonb(q)-'n' order by q.ended_at desc,q.id) filter(where q.n<=50),'[]'::jsonb),'truncated',count(*)>50)
 into result from (select x.id,x.kind,x.started_at,x.ended_at,x.raw_us,x.service_date,x.zone,
 case when x.matter_id is not null and palma_private.is_participant(p_workspace,x.matter_id) then x.matter_id else null end matter,
 row_number() over(order by x.ended_at desc,x.id) n
 from palma_private.worktime_sessions x where x.workspace_id=p_workspace and x.actor_id=u and x.ended_at>=p_from and x.ended_at<p_to
 order by x.ended_at desc,x.id limit 51) q;
 return result;
end $$;
revoke all on function public.palma_worktime_state(uuid),public.palma_worktime_command(uuid,text,text,bigint,uuid,uuid),public.palma_worktime_sessions(uuid,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.palma_worktime_state(uuid),public.palma_worktime_command(uuid,text,text,bigint,uuid,uuid),public.palma_worktime_sessions(uuid,timestamptz,timestamptz) to authenticated;

-- Transitional interlock. Keep existing receipts and historical rows immutable; both start paths take the same actor-wide lock.
create or replace function public.palma_time_snapshot(p_workspace uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); v bigint; s palma_private.time_sessions%rowtype; t timestamptz;
begin
 if u is null or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('palma.time.v1:'||u::text,0));
 if palma_private.actor() is distinct from u or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 select revision into v from palma_private.time_cursor where actor=u;
 select * into s from palma_private.time_sessions where actor=u and state<>'stopped';
 t:=clock_timestamp();
 if s.id is null then
  if exists(select 1 from palma_private.worktime_clocks x where x.actor_id=u and x.kind='activity' and x.state<>'idle') then return jsonb_build_object('state','blocked','revision',coalesce(v,0),'server_now',t); end if;
  return jsonb_build_object('state','idle','revision',coalesce(v,0),'server_now',t);
 end if;
 if s.workspace_id<>p_workspace then return jsonb_build_object('state','blocked','revision',v,'server_now',t); end if;
 if t<s.updated_at then return jsonb_build_object('state','unavailable','revision',v,'server_now',t); end if;
 return jsonb_build_object('state',s.state,'revision',v,'session',s.id,'accumulated_ms',s.accumulated_ms,'anchor',s.anchor,'server_now',t);
end $$;

-- Actor-wide serialization; expected revision also guards a stale idle/start intent.
-- A repeated operation returns its original receipt, never a new transition.
create or replace function public.palma_time_command(p_workspace uuid,p_session uuid,p_operation uuid,p_command text,p_expected_revision bigint) returns jsonb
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
  if s.id is not null or exists(select 1 from palma_private.worktime_clocks x where x.actor_id=u and x.kind='activity' and x.state<>'idle') then return jsonb_build_object('status','conflict'); end if;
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

