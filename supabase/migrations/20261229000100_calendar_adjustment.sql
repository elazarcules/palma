-- Personal calendar event adjustment; no attendee, legal deadline or billing mutations.
create table palma_private.calendar_adjust_receipts(
 workspace_id uuid not null, owner_id uuid not null, request_id uuid not null,
 event_id uuid not null references palma_private.calendar_events(id),
 mode text not null check(mode in ('move','resize_start','resize_end')),
 starts_at timestamptz not null, ends_at timestamptz not null,
 preview_revision text not null check(preview_revision ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,owner_id,request_id),
 foreign key(workspace_id,owner_id) references public.memberships(workspace_id,user_id),
 check(starts_at<ends_at)
);
alter table palma_private.calendar_adjust_receipts enable row level security;
revoke all on palma_private.calendar_adjust_receipts from public,anon,authenticated,service_role;

-- Compute freshness from the current event and every intersecting busy interval, excluding self.
create function palma_private.calendar_adjust_snapshot(w uuid,u uuid,i uuid,m text,s timestamptz,e timestamptz) returns jsonb
language plpgsql stable security definer set search_path='' as $snapshot$
declare a palma_private.calendar_events%rowtype; conflicts bigint; others jsonb; rev text; supported boolean;
begin
 if i is null or m is null or m not in ('move','resize_start','resize_end') then
  raise exception 'Invalid adjustment' using errcode='22023';end if;
 select * into a from palma_private.calendar_events where id=i and workspace_id=w and owner_id=u;
 if not found then raise exception 'Access denied' using errcode='42501';end if;
 perform palma_private.calendar_validate(s,e,a.before_minutes,a.after_minutes);
 -- Shape constraints are evaluated against the current event, not a client-supplied original.
 supported:=a.cancelled_at is null and e-s>=interval '10 minutes'
 and mod(extract(epoch from a.starts_at),300)=0 and mod(extract(epoch from a.ends_at),300)=0
 and mod(extract(epoch from s),300)=0 and mod(extract(epoch from e),300)=0
 and case m when 'move' then e-s=a.ends_at-a.starts_at
 when 'resize_start' then e=a.ends_at when 'resize_end' then s=a.starts_at else false end;
 select count(*),coalesce(jsonb_agg(jsonb_build_array(x.id,x.schedule_revision,
 extract(epoch from x.busy_start),extract(epoch from x.busy_end)) order by x.id),'[]'::jsonb)
 into conflicts,others from palma_private.calendar_events x
 where x.workspace_id=w and x.owner_id=u and x.cancelled_at is null and x.id<>i
 and x.busy_start<e+a.after_minutes*interval '1 minute' and x.busy_end>s-a.before_minutes*interval '1 minute';
 rev:=encode(sha256(convert_to(jsonb_build_array('palma.calendar.adjust.v1',w,u,i,m,a.schedule_revision,
 extract(epoch from a.starts_at),extract(epoch from a.ends_at),a.cancelled_at is not null,
 a.before_minutes,a.after_minutes,extract(epoch from s),extract(epoch from e),others)::text,'UTF8')),'hex');
 return jsonb_build_object('revision',rev,'supported',supported,'event',i,'mode',m,
 'currentStart',a.starts_at,'currentEnd',a.ends_at,'start',s,'end',e,
 'before',a.before_minutes,'after',a.after_minutes,'conflicts',conflicts,
 'coverage','own_workspace_calendar_only');
end $snapshot$;
revoke all on function palma_private.calendar_adjust_snapshot(uuid,uuid,uuid,text,timestamptz,timestamptz) from public,anon,authenticated,service_role;

create function public.palma_calendar_adjust_preview(p_workspace uuid,p_event uuid,p_mode text,p_start timestamptz,p_end timestamptz) returns jsonb
language plpgsql stable security definer set search_path='' as $preview$
declare u uuid:=palma_private.calendar_actor(p_workspace); snap jsonb;
begin
 snap:=palma_private.calendar_adjust_snapshot(p_workspace,u,p_event,p_mode,p_start,p_end);
 if not (snap->>'supported')::boolean then raise exception 'Unsupported adjustment' using errcode='22023';end if;
 return snap-'supported';
end $preview$;

create function public.palma_calendar_adjust_apply(p_workspace uuid,p_event uuid,p_mode text,p_start timestamptz,p_end timestamptz,p_request uuid,p_revision text,p_confirmed boolean) returns jsonb
language plpgsql security definer set search_path='' as $apply$
declare u uuid:=palma_private.calendar_actor(p_workspace); prior palma_private.calendar_adjust_receipts%rowtype; snap jsonb;
begin
 if p_request is null or p_confirmed is distinct from true or coalesce(p_revision,'') !~ '^[a-f0-9]{64}$'
 then raise exception 'Explicit adjustment confirmation required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_workspace::text||':'||u::text||':calendar',0));
 if palma_private.calendar_actor(p_workspace) is distinct from u then raise exception 'Access denied' using errcode='42501';end if;
 select * into prior from palma_private.calendar_adjust_receipts where workspace_id=p_workspace and owner_id=u and request_id=p_request;
 if found then
  if prior.event_id is distinct from p_event or prior.mode is distinct from p_mode or prior.starts_at is distinct from p_start
  or prior.ends_at is distinct from p_end or prior.preview_revision is distinct from p_revision
  then raise exception 'Request payload changed' using errcode='22023';end if;
  return jsonb_build_object('status','applied','replayed',true,'event',prior.event_id,'mode',prior.mode,'start',prior.starts_at,'end',prior.ends_at);
 end if;
 snap:=palma_private.calendar_adjust_snapshot(p_workspace,u,p_event,p_mode,p_start,p_end);
 if snap->>'revision' is distinct from p_revision then return jsonb_build_object('status','stale');end if;
 if not (snap->>'supported')::boolean then raise exception 'Unsupported adjustment' using errcode='22023';end if;
 if (snap->>'conflicts')::bigint<>0 then return jsonb_build_object('status','conflict');end if;
 if (snap->>'currentStart')::timestamptz=p_start and (snap->>'currentEnd')::timestamptz=p_end then return jsonb_build_object('status','unchanged');end if;
 update palma_private.calendar_events set
 original_starts_at=coalesce(original_starts_at,starts_at),original_ends_at=coalesce(original_ends_at,ends_at),
 starts_at=p_start,ends_at=p_end,busy_start=p_start-before_minutes*interval '1 minute',
 busy_end=p_end+after_minutes*interval '1 minute',schedule_revision=schedule_revision+1
 where id=p_event and workspace_id=p_workspace and owner_id=u and cancelled_at is null;
 if not found then raise exception 'Event changed' using errcode='22023';end if;
 insert into palma_private.calendar_adjust_receipts(workspace_id,owner_id,request_id,event_id,mode,starts_at,ends_at,preview_revision)
 values(p_workspace,u,p_request,p_event,p_mode,p_start,p_end,p_revision);
 perform palma_private.record_event(p_workspace,'calendar.adjusted',p_event);
 return jsonb_build_object('status','applied','replayed',false,'event',p_event,'mode',p_mode,'start',p_start,'end',p_end);
end $apply$;
revoke all on function public.palma_calendar_adjust_preview(uuid,uuid,text,timestamptz,timestamptz),public.palma_calendar_adjust_apply(uuid,uuid,text,timestamptz,timestamptz,uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.palma_calendar_adjust_preview(uuid,uuid,text,timestamptz,timestamptz),public.palma_calendar_adjust_apply(uuid,uuid,text,timestamptz,timestamptz,uuid,text,boolean) to authenticated;
