-- Rewind 4.3.2, first local reference: task status only.
-- All existing writes, including the legacy completion RPC, advance the revision.
alter table public.resources add column revision bigint not null default 0 check (revision>=0);
create function palma_private.bump_resource_revision() returns trigger
language plpgsql set search_path='' as $$
begin
 new.revision:=old.revision+1;
 return new;
end $$;
revoke all on function palma_private.bump_resource_revision() from public,anon,authenticated;
create trigger palma_resource_revision before update on public.resources
for each row execute function palma_private.bump_resource_revision();

create table palma_private.task_actions(
 actor uuid not null references auth.users(id),
 operation_id uuid not null,
 workspace_id uuid not null,
 resource_id uuid not null,
 command text not null check(command in ('complete','undo','redo')),
 parent_id uuid,
 expected_revision bigint not null check(expected_revision>=0),
 resulting_revision bigint not null check(resulting_revision=expected_revision+1),
 resulting_status text not null check(resulting_status in ('open','completed')),
 created_at timestamptz not null default clock_timestamp(),
 primary key(actor,operation_id),
 foreign key(workspace_id,resource_id) references public.resources(workspace_id,id),
 foreign key(actor,parent_id) references palma_private.task_actions(actor,operation_id),
 check((command='complete')=(parent_id is null))
);
alter table palma_private.task_actions enable row level security;
revoke all on palma_private.task_actions from public,anon,authenticated;
create index task_actions_history on palma_private.task_actions(actor,workspace_id,created_at desc);

-- Narrower than legacy completion: only a current participant assigned the task.
-- Guests retain their existing completion RPC, not new compensation privileges.
create function palma_private.can_rewind_task(w uuid,r_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.resources r
 where r.workspace_id=w and r.id=r_id and r.kind='task'
 and r.assignee_id=palma_private.actor()
 and palma_private.is_participant(w,r.matter_id)
 and palma_private.can_resource(w,r_id,'complete'))
$$;
revoke all on function palma_private.can_rewind_task(uuid,uuid) from public,anon,authenticated;

create function public.palma_task_action(p_workspace uuid,p_resource uuid,p_operation uuid,
 p_command text,p_expected_revision bigint,p_parent uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); r public.resources%rowtype;
 prior palma_private.task_actions%rowtype; parent palma_private.task_actions%rowtype; next_status text;
begin
 if u is null or not palma_private.can_rewind_task(p_workspace,p_resource) then
  raise exception 'Access denied' using errcode='42501';
 end if;
 if p_operation is null or p_expected_revision is null or p_expected_revision<0
 or p_command is null or p_command not in ('complete','undo','redo')
 or ((p_command='complete') is distinct from (p_parent is null)) then
  raise exception 'Invalid action' using errcode='22023';
 end if;
 -- Serialize retries with the same actor/operation ID, then serialize task writes.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text||':'||p_operation::text,0));
 select * into r from public.resources where workspace_id=p_workspace and id=p_resource and kind='task' for update;
 if not found or not palma_private.can_rewind_task(p_workspace,p_resource) then
  raise exception 'Access denied' using errcode='42501';
 end if;
 select * into prior from palma_private.task_actions where actor=u and operation_id=p_operation;
 if found then
  if prior.workspace_id<>p_workspace or prior.resource_id<>p_resource or prior.command<>p_command
   or prior.expected_revision<>p_expected_revision or prior.parent_id is distinct from p_parent then
   raise exception 'Operation mismatch' using errcode='22023';
  end if;
  return jsonb_build_object('state','committed','operation',p_operation,'revision',prior.resulting_revision,'status',prior.resulting_status,'replayed',true);
 end if;
 if p_command<>'complete' then
  select * into parent from palma_private.task_actions where actor=u and operation_id=p_parent
   and workspace_id=p_workspace and resource_id=p_resource;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  if (p_command='undo' and parent.command not in ('complete','redo'))
    or (p_command='redo' and parent.command<>'undo') then
   raise exception 'Invalid parent' using errcode='22023';
  end if;
  if parent.resulting_revision<>p_expected_revision or parent.resulting_status<>r.status then
   return jsonb_build_object('state','conflict');
  end if;
 end if;
 next_status:=case when p_command='undo' then 'open' else 'completed' end;
 if r.revision<>p_expected_revision or r.status=next_status then
  return jsonb_build_object('state','conflict');
 end if;
 update public.resources set status=next_status where id=r.id returning * into r;
 insert into palma_private.task_actions(actor,operation_id,workspace_id,resource_id,command,parent_id,expected_revision,resulting_revision,resulting_status)
 values(u,p_operation,p_workspace,p_resource,p_command,p_parent,p_expected_revision,r.revision,r.status);
 perform palma_private.record_event(p_workspace,case p_command when 'complete' then 'task.completed' when 'undo' then 'task.completion_undone' else 'task.completion_redone' end,p_resource);
 return jsonb_build_object('state','committed','operation',p_operation,'revision',r.revision,'status',r.status,'replayed',false);
end $$;

-- Own committed actions only; history disappears when task authority is lost.
create function public.palma_task_history(p_workspace uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); result jsonb;
begin
 if u is null or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 select coalesce(jsonb_agg(to_jsonb(h) order by h.created_at desc,h.revision desc),'[]'::jsonb) into result from (
 select a.operation_id as operation,a.resource_id as task,a.command,a.resulting_revision as revision,
 a.resulting_status as status,a.created_at,(r.revision=a.resulting_revision) as reversible
 from palma_private.task_actions a join public.resources r on r.id=a.resource_id and r.workspace_id=a.workspace_id
 where a.actor=u and a.workspace_id=p_workspace and palma_private.can_rewind_task(p_workspace,a.resource_id)
 order by a.created_at desc,a.resulting_revision desc limit 50
 ) h;
 return result;
end $$;
revoke all on function public.palma_task_action(uuid,uuid,uuid,text,bigint,uuid),public.palma_task_history(uuid) from public,anon,authenticated;
grant execute on function public.palma_task_action(uuid,uuid,uuid,text,bigint,uuid),public.palma_task_history(uuid) to authenticated;
