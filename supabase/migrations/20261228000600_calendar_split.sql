-- Personal workspace calendar only. No matter deadlines, attendee updates or billing.
alter table palma_private.calendar_events
 add column schedule_revision bigint not null default 0 check(schedule_revision>=0),
 add column original_starts_at timestamptz,
 add column original_ends_at timestamptz,
 add constraint calendar_original_pair check((original_starts_at is null and original_ends_at is null) or
 (original_starts_at is not null and original_ends_at is not null and original_starts_at<original_ends_at));
-- Preserve exact original create-request replay even after later time changes.
create or replace function public.palma_calendar_record(p_workspace uuid,p_title text,p_start timestamptz,p_end timestamptz,p_before integer,p_after integer,p_request uuid,p_revision text,p_accept_overlap boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.calendar_actor(p_workspace); t text:=btrim(p_title);
 prior palma_private.calendar_events%rowtype; snap jsonb; new_id uuid;
begin
 perform palma_private.calendar_validate(p_start,p_end,p_before,p_after);
 if t is null or length(t) not between 1 and 240 or t ~ '[[:cntrl:]]' or p_request is null
 or p_revision is null or p_revision !~ '^[a-f0-9]{64}$' or p_accept_overlap is null
 then raise exception 'Invalid calendar request' using errcode='22023'; end if;
 -- All creates/cancels for this owner and workspace serialize, including concurrent requests.
 perform pg_advisory_xact_lock(hashtextextended(p_workspace::text||':'||u::text||':calendar',0));
 if palma_private.calendar_actor(p_workspace) is distinct from u then raise exception 'Access denied' using errcode='42501'; end if;
 select * into prior from palma_private.calendar_events where workspace_id=p_workspace and owner_id=u and request_id=p_request;
 if found then
  if prior.title is distinct from t or coalesce(prior.original_starts_at,prior.starts_at) is distinct from p_start or coalesce(prior.original_ends_at,prior.ends_at) is distinct from p_end
   or prior.before_minutes is distinct from p_before or prior.after_minutes is distinct from p_after
  then raise exception 'Request payload changed' using errcode='22023'; end if;
  return jsonb_build_object('status',case when prior.cancelled_at is null then 'existing' else 'cancelled' end,'id',prior.id);
 end if;
 snap:=palma_private.calendar_conflict_snapshot(p_workspace,u,p_start,p_end,p_before,p_after);
 if snap->>'revision' is distinct from p_revision then return jsonb_build_object('status','stale'); end if;
 if (snap->>'count')::integer>0 and not p_accept_overlap then return jsonb_build_object('status','conflict'); end if;
 insert into palma_private.calendar_events(workspace_id,owner_id,request_id,title,starts_at,ends_at,before_minutes,after_minutes,busy_start,busy_end)
 values(p_workspace,u,p_request,t,p_start,p_end,p_before,p_after,p_start-p_before*interval '1 minute',p_end+p_after*interval '1 minute')
 returning id into new_id;
 perform palma_private.record_event(p_workspace,case when (snap->>'count')::integer>0 then 'calendar.recorded_overlap_ack' else 'calendar.recorded' end,new_id);
 return jsonb_build_object('status','created','id',new_id);
end $$;

create table palma_private.calendar_split_receipts(
 workspace_id uuid not null, owner_id uuid not null, request_id uuid not null,
 first_id uuid not null references palma_private.calendar_events(id),
 second_id uuid not null references palma_private.calendar_events(id),
 boundary timestamptz not null, preview_revision text not null check(preview_revision ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,owner_id,request_id),
 foreign key(workspace_id,owner_id) references public.memberships(workspace_id,user_id),
 check(first_id<>second_id)
);
alter table palma_private.calendar_split_receipts enable row level security;
revoke all on palma_private.calendar_split_receipts from public,anon,authenticated,service_role;
-- The whole original window and its external buffers stay unchanged. Inner buffers
-- must be zero, so the split cannot create a conflict between the two events.
create function palma_private.calendar_split_snapshot(w uuid,u uuid,f uuid,g uuid,b timestamptz) returns jsonb
language plpgsql stable security definer set search_path='' as $snapshot$
declare a palma_private.calendar_events%rowtype; z palma_private.calendar_events%rowtype; conflicts integer; rev text;
begin
 if f is null or g is null or f=g or b is null or not isfinite(b) then raise exception 'Invalid split' using errcode='22023';end if;
 select * into a from palma_private.calendar_events where id=f and workspace_id=w and owner_id=u;
 if not found then raise exception 'Access denied' using errcode='42501';end if;
 select * into z from palma_private.calendar_events where id=g and workspace_id=w and owner_id=u;
 if not found then raise exception 'Access denied' using errcode='42501';end if;
 if a.cancelled_at is not null or z.cancelled_at is not null or a.ends_at<>z.starts_at
 or a.after_minutes<>0 or z.before_minutes<>0 or z.ends_at-a.starts_at>interval '4 hours'
 or a.ends_at-a.starts_at<interval '10 minutes' or z.ends_at-z.starts_at<interval '10 minutes'
 or b-a.starts_at<interval '10 minutes' or z.ends_at-b<interval '10 minutes'
 or mod(extract(epoch from a.starts_at),300)<>0 or mod(extract(epoch from a.ends_at),300)<>0
 or mod(extract(epoch from z.ends_at),300)<>0 or mod(extract(epoch from b),300)<>0
 then raise exception 'Unsupported adjacent appointments' using errcode='22023';end if;
 select count(*) into conflicts from palma_private.calendar_events x where x.workspace_id=w and x.owner_id=u and x.cancelled_at is null
 and x.id not in (f,g) and x.busy_start<z.busy_end and x.busy_end>a.busy_start;
 rev:=encode(sha256(convert_to(jsonb_build_array('palma.calendar.split.v1',w,u,f,g,a.schedule_revision,z.schedule_revision,
 extract(epoch from a.starts_at),extract(epoch from a.ends_at),extract(epoch from z.ends_at),
 a.before_minutes,z.after_minutes,extract(epoch from b),conflicts)::text,'UTF8')),'hex');
 return jsonb_build_object('revision',rev,'conflicts',conflicts,'first',f,'second',g,'start',a.starts_at,'currentBoundary',a.ends_at,
 'end',z.ends_at,'boundary',b,'coverage','own_workspace_calendar_only');
end $snapshot$;
revoke all on function palma_private.calendar_split_snapshot(uuid,uuid,uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
create function public.palma_calendar_split_preview(p_workspace uuid,p_first uuid,p_second uuid,p_boundary timestamptz) returns jsonb
language plpgsql stable security definer set search_path='' as $preview$
declare u uuid:=palma_private.calendar_actor(p_workspace);
begin
 return palma_private.calendar_split_snapshot(p_workspace,u,p_first,p_second,p_boundary);
end $preview$;
create function public.palma_calendar_split_apply(p_workspace uuid,p_first uuid,p_second uuid,p_boundary timestamptz,p_request uuid,p_revision text,p_confirmed boolean) returns jsonb
language plpgsql security definer set search_path='' as $apply$
declare u uuid:=palma_private.calendar_actor(p_workspace); prior palma_private.calendar_split_receipts%rowtype; snap jsonb;
begin
 if p_request is null or p_confirmed is distinct from true or coalesce(p_revision,'') !~ '^[a-f0-9]{64}$'
 then raise exception 'Explicit split confirmation required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_workspace::text||':'||u::text||':calendar',0));
 if palma_private.calendar_actor(p_workspace) is distinct from u then raise exception 'Access denied' using errcode='42501';end if;
 select * into prior from palma_private.calendar_split_receipts where workspace_id=p_workspace and owner_id=u and request_id=p_request;
 if found then
  if prior.first_id is distinct from p_first or prior.second_id is distinct from p_second or prior.boundary is distinct from p_boundary or prior.preview_revision is distinct from p_revision
  then raise exception 'Request payload changed' using errcode='22023';end if;
  return jsonb_build_object('status','applied','replayed',true,'first',prior.first_id,'second',prior.second_id,'boundary',prior.boundary);
 end if;
 snap:=palma_private.calendar_split_snapshot(p_workspace,u,p_first,p_second,p_boundary);
 if snap->>'revision' is distinct from p_revision then return jsonb_build_object('status','stale');end if;
 if (snap->>'conflicts')::integer<>0 then return jsonb_build_object('status','conflict');end if;
 if (snap->>'currentBoundary')::timestamptz=p_boundary then return jsonb_build_object('status','unchanged');end if;
 -- Serialize with the existing create/cancel operations; all writes roll back together.
 update palma_private.calendar_events set original_starts_at=coalesce(original_starts_at,starts_at),original_ends_at=coalesce(original_ends_at,ends_at),
 ends_at=p_boundary,busy_end=p_boundary,schedule_revision=schedule_revision+1
 where id=p_first and workspace_id=p_workspace and owner_id=u and cancelled_at is null;
 if not found then raise exception 'First event changed' using errcode='22023';end if;
 update palma_private.calendar_events set original_starts_at=coalesce(original_starts_at,starts_at),original_ends_at=coalesce(original_ends_at,ends_at),
 starts_at=p_boundary,busy_start=p_boundary,schedule_revision=schedule_revision+1
 where id=p_second and workspace_id=p_workspace and owner_id=u and cancelled_at is null;
 if not found then raise exception 'Second event changed' using errcode='22023';end if;
 insert into palma_private.calendar_split_receipts(workspace_id,owner_id,request_id,first_id,second_id,boundary,preview_revision)
 values(p_workspace,u,p_request,p_first,p_second,p_boundary,p_revision);
 perform palma_private.record_event(p_workspace,'calendar.split_adjusted',p_first);
 perform palma_private.record_event(p_workspace,'calendar.split_adjusted',p_second);
 return jsonb_build_object('status','applied','replayed',false,'first',p_first,'second',p_second,'boundary',p_boundary);
end $apply$;
revoke all on function public.palma_calendar_split_preview(uuid,uuid,uuid,timestamptz),public.palma_calendar_split_apply(uuid,uuid,uuid,timestamptz,uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.palma_calendar_split_preview(uuid,uuid,uuid,timestamptz),public.palma_calendar_split_apply(uuid,uuid,uuid,timestamptz,uuid,text,boolean) to authenticated;
