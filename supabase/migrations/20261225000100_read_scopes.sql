-- Candidate set-based SELECT policies. No changes to write authorization or storage.
-- Every scope is derived from the current live identity; never cache across statements.
create index if not exists palma_participant_actor_idx on public.matter_participants(user_id,workspace_id,matter_id);
create index if not exists palma_membership_actor_active_idx on public.memberships(user_id,workspace_id) where active;
create index if not exists palma_matter_denial_actor_idx on palma_private.matter_denials(user_id,workspace_id,matter_id);
create index if not exists palma_resource_denial_actor_idx on palma_private.resource_denials(user_id,workspace_id,resource_id);
create index if not exists palma_resource_matter_idx on public.resources(workspace_id,matter_id,id);

create function palma_private.readable_matter_pairs()
returns table(w uuid,m uuid)
language sql stable security definer set search_path='' as $$
 with actor as materialized (select palma_private.actor() as id)
 select p.workspace_id,p.matter_id
 from actor a join public.matter_participants p on p.user_id=a.id
 join public.memberships mb on mb.workspace_id=p.workspace_id and mb.user_id=a.id and mb.active
 where not exists(select 1 from palma_private.matter_denials d
 where d.user_id=a.id and d.workspace_id=p.workspace_id and d.matter_id=p.matter_id)
$$;

-- Metadata guests can read the granted resource only. Versions remain participant-only.
create function palma_private.readable_resource_pairs(participant_documents_only boolean)
returns table(w uuid,r uuid)
language sql stable security definer set search_path='' as $$
 with actor as materialized (select palma_private.actor() as id),
 participant_scope as materialized (
  select p.workspace_id,p.matter_id
  from actor a join public.matter_participants p on p.user_id=a.id
  join public.memberships mb on mb.workspace_id=p.workspace_id and mb.user_id=a.id and mb.active
  where not exists(select 1 from palma_private.matter_denials d
   where d.user_id=a.id and d.workspace_id=p.workspace_id and d.matter_id=p.matter_id)
 ), candidates as (
  select res.workspace_id,res.id,res.matter_id
  from participant_scope p join public.resources res on res.workspace_id=p.workspace_id and res.matter_id=p.matter_id
  where participant_documents_only is false or (participant_documents_only is true and res.kind='document')
  union
  select res.workspace_id,res.id,res.matter_id
  from actor a join palma_private.object_grants g on g.recipient_id=a.id and g.state='active' and g.expires_at>statement_timestamp()
  join public.resources res on res.workspace_id=g.workspace_id and res.id=g.resource_id
  where participant_documents_only is false
 )
 select c.workspace_id,c.id from candidates c cross join actor a
 where a.id is not null
 and not exists(select 1 from palma_private.matter_denials d
  where d.user_id=a.id and d.workspace_id=c.workspace_id and d.matter_id=c.matter_id)
 and not exists(select 1 from palma_private.resource_denials d
  where d.user_id=a.id and d.workspace_id=c.workspace_id and d.resource_id=c.id)
$$;
revoke all on function palma_private.readable_matter_pairs(),palma_private.readable_resource_pairs(boolean) from public,anon,authenticated,service_role;
grant execute on function palma_private.readable_matter_pairs(),palma_private.readable_resource_pairs(boolean) to authenticated;

alter policy matter_participant_read on public.matters using (
 (workspace_id,id) in (select w,m from palma_private.readable_matter_pairs())
);
alter policy participant_self_read on public.matter_participants using (
 user_id=(select palma_private.actor()) and
 (workspace_id,matter_id) in (select w,m from palma_private.readable_matter_pairs())
);
alter policy resource_read on public.resources using (
 (workspace_id,id) in (select w,r from palma_private.readable_resource_pairs(false))
);
alter policy document_version_participant_read on public.document_versions using (
 (workspace_id,document_id) in (select w,r from palma_private.readable_resource_pairs(true))
);

-- Keep invoker RLS and membership restriction. Joining authorized matters
-- preserves the exclusion of metadata-only guests from workspace search.
create or replace function public.palma_search_workspace(p_workspace uuid,p_query text)
returns table(id uuid,kind text,label text)
language sql stable security invoker set search_path='' as $$
 with q as materialized (
 select lower(btrim(p_query)) as needle
 where p_workspace is not null and char_length(btrim(p_query)) between 2 and 120
 and palma_private.is_member(p_workspace)
 ), visible_matters as materialized (
 select m.id,m.workspace_id,m.title from public.matters m where m.workspace_id=p_workspace
 ), hits as (
 select m.id,'matter'::text as kind,m.title as label from visible_matters m cross join q
 where strpos(lower(m.title),q.needle)>0
 union all
 select r.id,r.kind,r.title from public.resources r
 join visible_matters m on m.workspace_id=r.workspace_id and m.id=r.matter_id cross join q
 where r.workspace_id=p_workspace and strpos(lower(r.title),q.needle)>0
 )
 select h.id,h.kind,h.label from hits h order by lower(h.label),h.kind,h.id limit 20
$$;
