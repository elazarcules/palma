-- P1.2b.2: opt-in, expiring, same-workspace free/busy grants; local test only.
create table palma_private.calendar_availability_grants (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 owner_id uuid not null,
 viewer_id uuid not null,
 expires_at timestamptz not null,
 revoked_at timestamptz,
 check(owner_id<>viewer_id),
 unique(workspace_id,owner_id,viewer_id),
 foreign key(workspace_id,owner_id) references public.memberships(workspace_id,user_id) on delete cascade,
 foreign key(workspace_id,viewer_id) references public.memberships(workspace_id,user_id) on delete cascade
);
alter table palma_private.calendar_availability_grants enable row level security;
revoke all on palma_private.calendar_availability_grants from public,anon,authenticated;

create function palma_private.calendar_membership_revoked() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 update palma_private.calendar_availability_grants g set revoked_at=statement_timestamp()
 where g.workspace_id=new.workspace_id and (g.owner_id=new.user_id or g.viewer_id=new.user_id) and g.revoked_at is null;
 return new;
end $$;
create trigger calendar_membership_revoked after update of active on public.memberships
 for each row when(old.active and not new.active) execute function palma_private.calendar_membership_revoked();

create function public.palma_calendar_grant_availability(p_workspace uuid,p_viewer uuid,p_days integer) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.calendar_actor(p_workspace); result_id uuid;
begin
 if p_viewer is null or p_viewer=u or p_days is null or p_days not between 1 and 30 then
  raise exception 'Invalid availability grant' using errcode='22023'; end if;
 -- Membership rows lock in stable order so a concurrent revocation cannot resurrect a grant.
 perform 1 from public.memberships m where m.workspace_id=p_workspace and m.user_id in (u,p_viewer) order by m.user_id for share;
 if palma_private.calendar_actor(p_workspace) is distinct from u or not exists(
  select 1 from public.memberships m where m.workspace_id=p_workspace and m.user_id=p_viewer and m.active)
 then raise exception 'Access denied' using errcode='42501';end if;
 insert into palma_private.calendar_availability_grants(workspace_id,owner_id,viewer_id,expires_at)
 values(p_workspace,u,p_viewer,statement_timestamp()+p_days*interval '1 day')
 on conflict(workspace_id,owner_id,viewer_id) do update set expires_at=excluded.expires_at,revoked_at=null
 returning id into result_id;
 perform palma_private.record_event(p_workspace,'calendar.availability_granted',result_id);
 return result_id;
end $$;

create function public.palma_calendar_revoke_availability(p_workspace uuid,p_grant uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.calendar_actor(p_workspace); changed uuid;
begin
 update palma_private.calendar_availability_grants g set revoked_at=statement_timestamp()
 where g.workspace_id=p_workspace and g.owner_id=u and g.id=p_grant and g.revoked_at is null
 returning id into changed;
 if changed is null then return false;end if;
 perform palma_private.record_event(p_workspace,'calendar.availability_revoked',changed);
 return true;
end $$;

create function public.palma_calendar_availability_grants(p_workspace uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=palma_private.calendar_actor(p_workspace);result jsonb;
begin
 select jsonb_build_object('items',coalesce(jsonb_agg(to_jsonb(q)-'n' order by q.expires_at,q.id) filter(where q.n<=50),'[]'::jsonb),'truncated',count(*)>50) into result
 from(select g.id,g.viewer_id,g.expires_at,row_number() over(order by g.expires_at,g.id) n
 from palma_private.calendar_availability_grants g
 join public.memberships m on m.workspace_id=g.workspace_id and m.user_id=g.viewer_id and m.active
 where g.workspace_id=p_workspace and g.owner_id=u and g.revoked_at is null and g.expires_at>statement_timestamp()
 order by g.expires_at,g.id limit 51) q;
 return result;
end $$;

create function public.palma_calendar_freebusy(p_workspace uuid,p_actors uuid[],p_start timestamptz,p_end timestamptz) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=palma_private.calendar_actor(p_workspace); target uuid; n integer; blocks jsonb; result jsonb:='[]'::jsonb;
begin
 if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end)
 or p_start<timestamptz '1900-01-01 00:00:00+00' or p_end>timestamptz '2100-01-01 00:00:00+00'
 or p_end<=p_start or p_end-p_start>interval '7 days'
 or p_actors is null or array_ndims(p_actors) is distinct from 1 or cardinality(p_actors) not between 1 and 10
 or array_position(p_actors,null) is not null
 or (select count(distinct x) from unnest(p_actors) x)<>cardinality(p_actors)
 then raise exception 'Invalid availability query' using errcode='22023';end if;
 foreach target in array p_actors loop
  -- Unknown target, no grant, expired/revoked grant and inactive membership are indistinguishable.
  if target<>u and not exists(
   select 1 from palma_private.calendar_availability_grants g
   join public.memberships m on m.workspace_id=g.workspace_id and m.user_id=g.owner_id and m.active
   where g.workspace_id=p_workspace and g.owner_id=target and g.viewer_id=u
   and g.revoked_at is null and g.expires_at>statement_timestamp()) then
   result:=result||jsonb_build_array(jsonb_build_object('actor',target,'state','unknown','busy','[]'::jsonb));continue;
  end if;
  -- Merge overlapping and touching ranges, clip to requested window. No titles, IDs, counts or reasons.
  with bounded as (
   select tstzrange(greatest(x.busy_start,p_start),least(x.busy_end,p_end),'[)') r
   from palma_private.calendar_events x
   where x.workspace_id=p_workspace and x.owner_id=target and x.cancelled_at is null
   and x.busy_start<p_end and x.busy_end>p_start
   limit 201
  ), combined as (select count(*)::integer cnt,range_agg(r) spans from bounded)
  select c.cnt,coalesce((select jsonb_agg(jsonb_build_object('start',lower(z.r),'end',upper(z.r)) order by lower(z.r))
     from unnest(c.spans) as z(r)),'[]'::jsonb)
  into n,blocks from combined c;
  if n>200 then result:=result||jsonb_build_array(jsonb_build_object('actor',target,'state','unknown','busy','[]'::jsonb));
  else result:=result||jsonb_build_array(jsonb_build_object('actor',target,'state','known','busy',blocks));end if;
 end loop;
 return jsonb_build_object('coverage','consented_internal_workspace_calendars_only','participants',result);
end $$;

revoke all on function palma_private.calendar_membership_revoked() from public,anon,authenticated;
revoke all on function public.palma_calendar_grant_availability(uuid,uuid,integer),public.palma_calendar_revoke_availability(uuid,uuid),public.palma_calendar_availability_grants(uuid),public.palma_calendar_freebusy(uuid,uuid[],timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.palma_calendar_grant_availability(uuid,uuid,integer),public.palma_calendar_revoke_availability(uuid,uuid),public.palma_calendar_availability_grants(uuid),public.palma_calendar_freebusy(uuid,uuid[],timestamptz,timestamptz) to authenticated;
