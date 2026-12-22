-- P1.2b.1: isolated personal calendar within a workspace, local test accounts only.
-- UTC instants, explicit buffers, no invitations, matter links or legal-deadline mutation.
create table palma_private.calendar_events (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 owner_id uuid not null,
 request_id uuid not null,
 title text not null check (length(btrim(title)) between 1 and 240),
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 before_minutes integer not null check (before_minutes between 0 and 120),
 after_minutes integer not null check (after_minutes between 0 and 120),
 busy_start timestamptz not null,
 busy_end timestamptz not null,
 cancelled_at timestamptz,
 created_at timestamptz not null default now(),
 check (ends_at > starts_at and ends_at-starts_at <= interval '24 hours'),
 check (busy_start=starts_at-before_minutes*interval '1 minute' and busy_end=ends_at+after_minutes*interval '1 minute'),
 foreign key(workspace_id,owner_id) references public.memberships(workspace_id,user_id),
 unique(workspace_id,owner_id,request_id)
);
create index calendar_events_scope on palma_private.calendar_events(workspace_id,owner_id,busy_start,busy_end) where cancelled_at is null;
alter table palma_private.calendar_events enable row level security;
revoke all on palma_private.calendar_events from public,anon,authenticated;

create function palma_private.calendar_actor(w uuid) returns uuid
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=palma_private.actor();
begin
 if u is null or not palma_private.is_member(w) then raise exception 'Access denied' using errcode='42501'; end if;
 return u;
end $$;
create function palma_private.calendar_validate(s timestamptz,e timestamptz,b integer,a integer) returns void
language plpgsql immutable set search_path='' as $$
begin
 if s is null or e is null or not isfinite(s) or not isfinite(e)
 or s < timestamptz '1900-01-01 00:00:00+00' or e > timestamptz '2100-01-01 00:00:00+00'
 or e<=s or e-s>interval '24 hours' or b is null or a is null or b not between 0 and 120 or a not between 0 and 120
 then raise exception 'Invalid calendar interval' using errcode='22023'; end if;
end $$;
-- Fingerprint is a freshness comparison, never an authorization token. Only own active events.
create function palma_private.calendar_conflict_snapshot(w uuid,u uuid,s timestamptz,e timestamptz,b integer,a integer) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('count',count(*),'revision',
 encode(sha256(convert_to(jsonb_build_array(w,u,extract(epoch from s),extract(epoch from e),b,a,
 coalesce(jsonb_agg(x.id order by x.id),'[]'::jsonb))::text,'UTF8')),'hex'))
 from palma_private.calendar_events x
 where x.workspace_id=w and x.owner_id=u and x.cancelled_at is null
 and x.busy_start < e+a*interval '1 minute' and x.busy_end > s-b*interval '1 minute'
$$;
create function public.palma_calendar_preview(p_workspace uuid,p_start timestamptz,p_end timestamptz,p_before integer,p_after integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=palma_private.calendar_actor(p_workspace);
begin
 perform palma_private.calendar_validate(p_start,p_end,p_before,p_after);
 return palma_private.calendar_conflict_snapshot(p_workspace,u,p_start,p_end,p_before,p_after)
 || jsonb_build_object('coverage','own_workspace_calendar_only');
end $$;
create function public.palma_calendar_record(p_workspace uuid,p_title text,p_start timestamptz,p_end timestamptz,p_before integer,p_after integer,p_request uuid,p_revision text,p_accept_overlap boolean) returns jsonb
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
  if prior.title is distinct from t or prior.starts_at is distinct from p_start or prior.ends_at is distinct from p_end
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
create function public.palma_calendar_list(p_workspace uuid,p_start timestamptz,p_end timestamptz) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=palma_private.calendar_actor(p_workspace); result jsonb;
begin
 if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end)
 or p_start<timestamptz '1900-01-01 00:00:00+00' or p_end>timestamptz '2100-01-01 00:00:00+00'
 or p_end<=p_start or p_end-p_start>interval '31 days'
 then raise exception 'Invalid calendar range' using errcode='22023'; end if;
 select jsonb_build_object('items',coalesce(jsonb_agg(to_jsonb(q) order by q.starts_at,q.id) filter(where q.n<=50),'[]'::jsonb),'truncated',count(*)>50,'coverage','own_workspace_calendar_only') into result
 from (select x.id,x.title,x.starts_at,x.ends_at,x.before_minutes,x.after_minutes,row_number() over(order by x.starts_at,x.id) as n
 from palma_private.calendar_events x where x.workspace_id=p_workspace and x.owner_id=u and x.cancelled_at is null
 and x.busy_start<p_end and x.busy_end>p_start order by x.starts_at,x.id limit 51) q;
 return result;
end $$;
create function public.palma_calendar_cancel(p_workspace uuid,p_event uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.calendar_actor(p_workspace); prior palma_private.calendar_events%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_workspace::text||':'||u::text||':calendar',0));
 if palma_private.calendar_actor(p_workspace) is distinct from u then raise exception 'Access denied' using errcode='42501'; end if;
 select * into prior from palma_private.calendar_events where workspace_id=p_workspace and owner_id=u and id=p_event for update;
 if not found then raise exception 'Access denied' using errcode='42501'; end if;
 if prior.cancelled_at is not null then return false; end if;
 update palma_private.calendar_events set cancelled_at=now() where id=prior.id;
 perform palma_private.record_event(p_workspace,'calendar.cancelled',prior.id);
 return true;
end $$;
revoke all on function palma_private.calendar_actor(uuid),palma_private.calendar_validate(timestamptz,timestamptz,integer,integer),palma_private.calendar_conflict_snapshot(uuid,uuid,timestamptz,timestamptz,integer,integer) from public,anon,authenticated;
revoke all on function public.palma_calendar_preview(uuid,timestamptz,timestamptz,integer,integer),public.palma_calendar_record(uuid,text,timestamptz,timestamptz,integer,integer,uuid,text,boolean),public.palma_calendar_list(uuid,timestamptz,timestamptz),public.palma_calendar_cancel(uuid,uuid) from public,anon,authenticated;
grant execute on function public.palma_calendar_preview(uuid,timestamptz,timestamptz,integer,integer),public.palma_calendar_record(uuid,text,timestamptz,timestamptz,integer,integer,uuid,text,boolean),public.palma_calendar_list(uuid,timestamptz,timestamptz),public.palma_calendar_cancel(uuid,uuid) to authenticated;
