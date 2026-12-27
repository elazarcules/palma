-- Internal authoring reference, NOT a reviewed legal template, executable contract or signature.
-- Explicitly authored clauses are not validated for substantive legality or commercial consistency.
create table palma_private.finance_contract_drafts (
 workspace_id uuid not null,entity_id uuid not null,matter_id uuid not null,agreement_id uuid not null,version integer not null,
 revision integer not null check(revision between 1 and 1000000),actor uuid not null references auth.users(id),
 operation_id uuid not null,source_digest text not null,
 clauses jsonb not null,payload_text text not null check(octet_length(payload_text) between 1 and 65536),
 digest text not null check(digest=encode(sha256(convert_to(payload_text,'UTF8')),'hex')),
 created_at timestamptz not null default clock_timestamp(),
 primary key(agreement_id,version,revision),unique(actor,operation_id),
 foreign key(agreement_id,version) references palma_private.finance_agreement_snapshots(agreement_id,version),
 foreign key(workspace_id,entity_id,matter_id,agreement_id,version)
 references palma_private.finance_agreement_versions(workspace_id,entity_id,matter_id,agreement_id,version)
);
alter table palma_private.finance_contract_drafts enable row level security;
revoke all on table palma_private.finance_contract_drafts from public,anon,authenticated,service_role;
create trigger immutable before update or delete on palma_private.finance_contract_drafts for each row execute function palma_private.finance_immutable();
create function palma_private.contract_clauses_normalize(p jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare k text;v text;r jsonb:='{}';
begin
 if not palma_private.finance_exact(p,array['identity','scope','fees','payment','expenses','trust','tax','changes','termination','signature']) then raise exception 'Clause sections required' using errcode='22023';end if;
 for k in select jsonb_object_keys(p) loop
  if jsonb_typeof(p->k) is distinct from 'string' then raise exception 'Invalid clause' using errcode='22023';end if;
  v:=btrim(p->>k);
  if length(v) not between 1 and 300 or v ~ '[[:cntrl:]]' then raise exception 'Invalid clause length or content' using errcode='22023';end if;
  r:=r||jsonb_build_object(k,v);
 end loop;
 if octet_length(r::text)>6500 then raise exception 'Clause size limit' using errcode='22023';end if;
 return r;
end$$;
create function public.palma_finance_contract_read(p_workspace uuid,p_entity uuid,p_matter uuid,p_agreement uuid,p_version integer,p_revision integer default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r jsonb;d palma_private.finance_contract_drafts%rowtype;eligible boolean;latest integer;
begin
 r:=public.palma_finance_review_status(p_workspace,p_entity,p_matter,p_agreement,p_version);
 eligible:=(r->>'latest')::boolean and (r->>'bound')::boolean and palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,true)
 and (r->>'state'='internally-reviewed' or (r->>'state'='self-reviewed' and palma_private.finance_solo_review_access(p_workspace,p_entity,p_matter)))
 and exists(select 1 from palma_private.finance_agreement_snapshots s where s.workspace_id=p_workspace and s.entity_id=p_entity and s.matter_id=p_matter and s.agreement_id=p_agreement and s.version=p_version);
 select coalesce(max(revision),0) into latest from palma_private.finance_contract_drafts where agreement_id=p_agreement and version=p_version;
 select * into d from palma_private.finance_contract_drafts where workspace_id=p_workspace and entity_id=p_entity and matter_id=p_matter and agreement_id=p_agreement and version=p_version and revision=coalesce(p_revision,latest);
 if found then return jsonb_build_object('status','saved','version',p_version,'revision',d.revision,'latestRevision',latest,'canEdit',eligible and latest=d.revision,'payload',d.payload_text::jsonb,'digest',d.digest,'postable',false,'deliverable',false);end if;
 if p_revision is not null then raise exception 'Revision unavailable' using errcode='42501';end if;
 return jsonb_build_object('status','missing','version',p_version,'latestRevision',latest,'canEdit',eligible,'postable',false,'deliverable',false);
end$$;
create function public.palma_finance_contract_save(p_workspace uuid,p_entity uuid,p_matter uuid,p_agreement uuid,p_version integer,p_expected integer,p_operation uuid,p_clauses jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();s palma_private.finance_agreement_snapshots%rowtype;d palma_private.finance_contract_drafts%rowtype;r jsonb;c jsonb;source jsonb;raw text;n integer;
begin
 if u is null or not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,true) then raise exception 'Access denied' using errcode='42501';end if;
 if p_expected is null or p_expected not between 0 and 999999 or p_operation is null then raise exception 'Invalid revision' using errcode='22023';end if;
 c:=palma_private.contract_clauses_normalize(p_clauses);
 perform pg_advisory_xact_lock(hashtextextended('palma.finance.actor:'||u::text,0));
 perform pg_advisory_xact_lock(hashtextextended('palma.finance.entity:'||p_entity::text,0));
 perform 1 from palma_private.finance_entities x join palma_private.finance_terms_grants g on g.workspace_id=x.workspace_id and g.entity_id=x.id
 join public.memberships m on m.workspace_id=g.workspace_id and m.user_id=g.actor
 join public.matter_participants p on p.workspace_id=m.workspace_id and p.user_id=m.user_id
 where x.workspace_id=p_workspace and x.id=p_entity and x.active and g.actor=u and g.active and g.permission='edit' and m.active and p.matter_id=p_matter
 for share of x,g,m,p;
 if not found or not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,true) then raise exception 'Access denied' using errcode='42501';end if;
 r:=public.palma_finance_contract_read(p_workspace,p_entity,p_matter,p_agreement,p_version);
 if not (r->>'canEdit')::boolean then raise exception 'Draft authoring unavailable' using errcode='42501';end if;
 select * into strict s from palma_private.finance_agreement_snapshots where workspace_id=p_workspace and entity_id=p_entity and matter_id=p_matter and agreement_id=p_agreement and version=p_version;
 source:=s.payload_text::jsonb;
 if source#>>'{review,state}'='self-reviewed' then
  perform 1 from palma_private.finance_solo_review_policies where workspace_id=p_workspace and entity_id=p_entity and actor=u and active for share;
  if not found or not palma_private.finance_solo_review_access(p_workspace,p_entity,p_matter) then raise exception 'Solo policy unavailable' using errcode='42501';end if;
 end if;
 select * into d from palma_private.finance_contract_drafts where actor=u and operation_id=p_operation;
 if found then
  if (d.workspace_id,d.entity_id,d.matter_id,d.agreement_id,d.version,d.revision,d.clauses) is distinct from (p_workspace,p_entity,p_matter,p_agreement,p_version,p_expected+1,c) then raise exception 'Operation mismatch' using errcode='22023';end if;
  return public.palma_finance_contract_read(p_workspace,p_entity,p_matter,p_agreement,p_version,d.revision)||jsonb_build_object('replayed',true);
 end if;
 n:=(r->>'latestRevision')::integer;
 if n<>p_expected then return jsonb_build_object('status','conflict','postable',false,'deliverable',false);end if;
 -- Allowlist, not subtraction: never copy internal review, tariff keys, IDs, metadata or matter title.
 -- Fees, rates and payment wording are authored explicitly, with source visible separately.
 raw:=jsonb_build_object('schema','palma-contract-draft-v1','label','unsigned-unreviewed-draft',
 'issuer',source#>>'{entity,label}',
 'parties',(select jsonb_agg(jsonb_build_object('name',q->>'name','role',q->>'role') order by ord) from jsonb_array_elements(source->'parties') with ordinality as b(q,ord)),
 'effective_from',source->'effective_from','effective_until',source->'effective_until','currency','ILS','clauses',c)::text;
 insert into palma_private.finance_contract_drafts(workspace_id,entity_id,matter_id,agreement_id,version,revision,actor,operation_id,source_digest,clauses,payload_text,digest)
 values(p_workspace,p_entity,p_matter,p_agreement,p_version,n+1,u,p_operation,s.digest,c,raw,encode(sha256(convert_to(raw,'UTF8')),'hex'));
 return public.palma_finance_contract_read(p_workspace,p_entity,p_matter,p_agreement,p_version,n+1)||jsonb_build_object('replayed',false);
end$$;
revoke all on function palma_private.contract_clauses_normalize(jsonb),public.palma_finance_contract_read(uuid,uuid,uuid,uuid,integer,integer),public.palma_finance_contract_save(uuid,uuid,uuid,uuid,integer,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.palma_finance_contract_read(uuid,uuid,uuid,uuid,integer,integer),public.palma_finance_contract_save(uuid,uuid,uuid,uuid,integer,integer,uuid,jsonb) to authenticated;
