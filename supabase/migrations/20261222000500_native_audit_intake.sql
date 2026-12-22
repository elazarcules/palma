-- Native audit intake: client-reported metadata, never OS attestation.
-- Null matter is an explicitly unassigned workspace event, not a guessed case.
alter table palma_private.professional_events alter column matter_id drop not null;
alter table palma_private.professional_events add column reported_at timestamptz;
alter table palma_private.professional_events add constraint professional_summary_case_required check(kind<>'matter.summary.generated' or matter_id is not null);
alter table palma_private.professional_events add constraint professional_report_time_only check(reported_at is null or kind='capture.reported');

create function public.palma_ingest_capture_report(p_workspace uuid,p_matter uuid,p_request uuid,p_source text,p_reported_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); s uuid; e palma_private.professional_events%rowtype;
begin
 if u is null or not palma_private.is_member(p_workspace) or
 (p_matter is not null and not palma_private.is_participant(p_workspace,p_matter))
 then raise exception 'Access denied' using errcode='42501';end if;
 if p_request is null or p_source is null or p_source not in ('android_callback_report','ios_callback_report') or p_reported_at is null or not isfinite(p_reported_at)
 then raise exception 'Invalid report' using errcode='22023';end if;
 s:=(auth.jwt()->>'session_id')::uuid;
 perform pg_advisory_xact_lock(hashtextextended(u::text,319));
 select * into e from palma_private.professional_events where actor=u and request_id=p_request;
 if found then
  -- Reconnect may use a new live session of the SAME actor. Original receipt stays unchanged.
  if e.workspace_id is distinct from p_workspace or e.matter_id is distinct from p_matter or e.source is distinct from p_source
   or e.kind<>'capture.reported' or e.reported_at is distinct from p_reported_at
  then raise exception 'Request conflict' using errcode='22023';end if;
 else
  if p_reported_at>clock_timestamp()+interval '5 minutes' or p_reported_at<clock_timestamp()-interval '30 days'
  then raise exception 'Reported clock outside intake window' using errcode='22023';end if;
  if (select count(*) from palma_private.professional_events where actor=u and kind='capture.reported' and received_at>clock_timestamp()-interval '1 minute')>=60
  then raise exception 'Report rate limit' using errcode='22023';end if;
  insert into palma_private.professional_events(workspace_id,matter_id,actor,session_id,request_id,kind,source,reported_at)
  values(p_workspace,p_matter,u,s,p_request,'capture.reported',p_source,p_reported_at) returning * into e;
 end if;
 return jsonb_build_object('receipt',e.id,'request',e.request_id,'workspace',e.workspace_id,'matter',e.matter_id,
 'reported_at',e.reported_at,'received_at',e.received_at,'source',e.source,'assurance','client_report_only');
end $$;
revoke all on function public.palma_ingest_capture_report(uuid,uuid,uuid,text,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.palma_ingest_capture_report(uuid,uuid,uuid,text,timestamptz) to authenticated;

-- Unassigned reports are visible only to their own actor, in the current workspace.
-- Deliberately not shown in any matter's history or to a generic office administrator.
create function public.palma_list_unassigned_capture_reports(p_workspace uuid)
returns table(id uuid,reported_at timestamptz,received_at timestamptz,source text)
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=palma_private.actor();
begin
 if u is null or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 return query select e.id,e.reported_at,e.received_at,e.source from palma_private.professional_events e
 where e.actor=u and e.workspace_id=p_workspace and e.matter_id is null and e.kind='capture.reported'
 order by e.received_at desc,e.id desc limit 50;
end $$;
revoke all on function public.palma_list_unassigned_capture_reports(uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_list_unassigned_capture_reports(uuid) to authenticated;
