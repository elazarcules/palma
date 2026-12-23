-- P1: quiet, explicitly requested review inbox. Own actor only.
-- No claim, quote, raw document text or automatic legal-risk assessment.
create index review_inbox_actor_workspace_idx on palma_private.review_revisions(actor,workspace_id,created_at desc,id desc);
create index review_inbox_access_idx on palma_private.audit_events(actor,created_at desc) where action='review.inbox.opened';

create function public.palma_review_inbox(p_workspace uuid,p_before timestamptz default null,p_before_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); rows jsonb; next_cursor jsonb;
begin
 if u is null or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if (p_before is null)<>(p_before_id is null) or (p_before is not null and not isfinite(p_before))
 then raise exception 'Invalid cursor' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,329));
 if (select count(*) from palma_private.audit_events a where a.actor=u and a.action='review.inbox.opened' and a.created_at>clock_timestamp()-interval '1 minute')>=60
 then raise exception 'Review inbox rate limit' using errcode='22023';end if;
 with candidates as (
  select r.id,r.document_id,r.version_id,r.created_at,r.matter_id,jsonb_array_length(r.claims) total,
   palma_private.review_is_current(r) is_current,
   exists(select 1 from palma_private.review_approvals ap where ap.revision_id=r.id) approved,
   d.accepted,d.needs_revision,d.next_claim
  from palma_private.review_revisions r
  cross join lateral (
   select count(*) filter(where latest.decision='accept')::int accepted,
    count(*) filter(where latest.decision in ('correct','reject','needs_source'))::int needs_revision,
    (array_agg(c.n order by case when latest.decision='defer' then 1 else 0 end,c.n) filter(where latest.decision is distinct from 'accept'))[1] next_claim
   from generate_series(1,jsonb_array_length(r.claims)) c(n)
   left join lateral (select dd.decision from palma_private.review_decisions dd where dd.revision_id=r.id and dd.claim_no=c.n order by dd.seq desc limit 1) latest on true
  ) d
  where r.workspace_id=p_workspace and r.actor=u and palma_private.review_allowed(p_workspace,r.document_id)
  and not exists(select 1 from palma_private.review_revisions replacement where replacement.previous_id=r.id)
  and (p_before is null or (r.created_at,r.id)<(p_before,p_before_id))
 ), page as (
  select id,document_id,version_id,matter_id,created_at,total,accepted,
   case when not is_current then 'source_changed' when needs_revision>0 then 'needs_revision'
    when accepted=total then 'ready_for_completion' else 'pending' end status,
   coalesce(next_claim,1) next_claim
  from candidates where not (is_current and approved)
  order by created_at desc,id desc limit 31
 )
 select coalesce(jsonb_agg(to_jsonb(page) order by created_at desc,id desc),'[]'::jsonb) into rows from page;
 if jsonb_array_length(rows)>30 then
  next_cursor:=jsonb_build_object('at',rows->29->'created_at','id',rows->29->'id');
  rows:=rows-30;
 end if;
 -- Separate access record, not a case action or an outbox notification.
 insert into palma_private.audit_events(workspace_id,actor,action,object_id) values(p_workspace,u,'review.inbox.opened',p_workspace);
 return jsonb_build_object('workspace',p_workspace,'items',rows,'next',next_cursor);
end $$;
revoke all on function public.palma_review_inbox(uuid,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_review_inbox(uuid,timestamptz,uuid) to authenticated;
