-- Immutable commercial snapshot, not an executed contract or signed document.
-- The JSON text is stored verbatim. Hash covers those UTF-8 bytes, not rendered PDF.
create table palma_private.finance_agreement_snapshots (
 workspace_id uuid not null,entity_id uuid not null,matter_id uuid not null,agreement_id uuid not null,version integer not null,
 payload_text text not null check(octet_length(payload_text) between 1 and 131072),
 digest text not null check(digest=encode(sha256(convert_to(payload_text,'UTF8')),'hex')),
 actor uuid not null references auth.users(id),created_at timestamptz not null default clock_timestamp(),
 primary key(agreement_id,version),
 foreign key(workspace_id,entity_id,matter_id,agreement_id,version)
 references palma_private.finance_agreement_versions(workspace_id,entity_id,matter_id,agreement_id,version)
);
alter table palma_private.finance_agreement_snapshots enable row level security;
revoke all on table palma_private.finance_agreement_snapshots from public,anon,authenticated,service_role;
create trigger immutable before update or delete on palma_private.finance_agreement_snapshots
 for each row execute function palma_private.finance_immutable();
create function public.palma_finance_snapshot_read(p_workspace uuid,p_entity uuid,p_matter uuid,p_agreement uuid,p_version integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare s palma_private.finance_agreement_snapshots%rowtype;r jsonb;eligible boolean;
begin
 r:=public.palma_finance_review_status(p_workspace,p_entity,p_matter,p_agreement,p_version);
 select * into s from palma_private.finance_agreement_snapshots where workspace_id=p_workspace and entity_id=p_entity and matter_id=p_matter and agreement_id=p_agreement and version=p_version;
 if found then return jsonb_build_object('status','saved','version',p_version,'digest',s.digest,'payload',s.payload_text::jsonb,'created_at',s.created_at,'postable',false,'canCreate',false);end if;
 eligible:=(r->>'latest')::boolean and (r->>'bound')::boolean and palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,true)
 and (r->>'state'='internally-reviewed' or (r->>'state'='self-reviewed' and palma_private.finance_solo_review_access(p_workspace,p_entity,p_matter)));
 return jsonb_build_object('status','missing','version',p_version,'postable',false,'canCreate',eligible);
end$$;
create function public.palma_finance_snapshot_create(p_workspace uuid,p_entity uuid,p_matter uuid,p_agreement uuid,p_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();s jsonb;r jsonb;v palma_private.finance_agreement_versions%rowtype;payload jsonb;raw text;at_time timestamptz:=clock_timestamp();
begin
 if u is null or not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,true) then raise exception 'Access denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('palma.finance.actor:'||u::text,0));
 perform pg_advisory_xact_lock(hashtextextended('palma.finance.entity:'||p_entity::text,0));
 perform 1 from palma_private.finance_entities x join palma_private.finance_terms_grants g on g.workspace_id=x.workspace_id and g.entity_id=x.id
 join public.memberships m on m.workspace_id=g.workspace_id and m.user_id=g.actor
 join public.matter_participants p on p.workspace_id=m.workspace_id and p.user_id=m.user_id
 where x.workspace_id=p_workspace and x.id=p_entity and x.active and g.actor=u and g.active and g.permission='edit' and m.active and p.matter_id=p_matter
 for share of x,g,m,p;
 if not found or not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,true) then raise exception 'Access denied' using errcode='42501';end if;
 s:=public.palma_finance_snapshot_read(p_workspace,p_entity,p_matter,p_agreement,p_version);
 -- Natural idempotency: exactly one snapshot per immutable version. No client-provided content.
 if s->>'status'='saved' then return s||jsonb_build_object('replayed',true);end if;
 r:=public.palma_finance_review_status(p_workspace,p_entity,p_matter,p_agreement,p_version);
 if not (r->>'latest')::boolean then return jsonb_build_object('status','conflict','postable',false);end if;
 if not (s->>'canCreate')::boolean then raise exception 'Snapshot preparation unavailable' using errcode='42501';end if;
 if r->>'state'='self-reviewed' then
  perform 1 from palma_private.finance_solo_review_policies where workspace_id=p_workspace and entity_id=p_entity and actor=u and active for share;
  if not found or not palma_private.finance_solo_review_access(p_workspace,p_entity,p_matter) then raise exception 'Solo policy unavailable' using errcode='42501';end if;
 end if;
 select * into strict v from palma_private.finance_agreement_versions where workspace_id=p_workspace and entity_id=p_entity and matter_id=p_matter and agreement_id=p_agreement and version=p_version;
 payload:=jsonb_build_object(
  'schema','palma-commercial-snapshot-v1','purpose','internal-preparation-only','agreement',p_agreement,'version',p_version,
  'entity',jsonb_build_object('id',p_entity,'label',(select label from palma_private.finance_entities where workspace_id=p_workspace and id=p_entity)),
  'matter',jsonb_build_object('id',p_matter,'title',(select title from public.matters where workspace_id=p_workspace and id=p_matter)),
  'parties',public.palma_finance_agreement_parties(p_workspace,p_entity,p_matter,p_agreement,p_version)->'parties',
  'effective_from',v.effective_from,'effective_until',v.effective_until,
  'template',public.palma_finance_term_version(p_workspace,p_entity,v.template_id,v.template_version),
  'rate',case when v.rate_id is null then null else public.palma_finance_term_version(p_workspace,p_entity,v.rate_id,v.rate_version) end,
  'review',jsonb_build_object('state',r->>'state','events',r->'events'),
  'prepared_at',at_time,'currency','ILS',
  'signed',false,'postable',false,'legal_text_complete',false);
 raw:=payload::text;
 insert into palma_private.finance_agreement_snapshots(workspace_id,entity_id,matter_id,agreement_id,version,payload_text,digest,actor,created_at)
 values(p_workspace,p_entity,p_matter,p_agreement,p_version,raw,encode(sha256(convert_to(raw,'UTF8')),'hex'),u,at_time);
 return public.palma_finance_snapshot_read(p_workspace,p_entity,p_matter,p_agreement,p_version)||jsonb_build_object('replayed',false);
end$$;
revoke all on function public.palma_finance_snapshot_read(uuid,uuid,uuid,uuid,integer),public.palma_finance_snapshot_create(uuid,uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.palma_finance_snapshot_read(uuid,uuid,uuid,uuid,integer),public.palma_finance_snapshot_create(uuid,uuid,uuid,uuid,integer) to authenticated;
