-- Local reference archive only. No ready envelope, consent, invite or signature state.
create table palma_private.sign_preparation_reviews (
 draft_id uuid not null,
 draft_revision integer not null,
 review_text text not null check(octet_length(review_text) between 1 and 1048576),
 review_sha256 text not null check(review_sha256=encode(sha256(convert_to(review_text,'UTF8')),'hex')),
 created_at timestamptz not null default clock_timestamp(),
 primary key(draft_id,draft_revision),
 foreign key(draft_id,draft_revision) references palma_private.sign_draft_versions(draft_id,revision)
);
alter table palma_private.sign_preparation_reviews enable row level security;
revoke all on palma_private.sign_preparation_reviews from public,anon,authenticated,service_role;
create trigger immutable before update or delete on palma_private.sign_preparation_reviews
for each row execute function palma_private.sign_draft_immutable();

-- Service-only input for a local reference operator. Not a signer or owner session.
create function public.palma_sign_review_source(p_workspace uuid,p_matter uuid,p_draft uuid,p_revision integer) returns jsonb
language plpgsql stable security definer set search_path='' as $source$
declare h palma_private.sign_drafts%rowtype; d palma_private.sign_draft_versions%rowtype; manifest jsonb;
begin
 select * into h from palma_private.sign_drafts where id=p_draft and workspace_id=p_workspace and matter_id=p_matter;
 if not found then raise exception 'Review source unavailable' using errcode='22023';end if;
 select * into d from palma_private.sign_draft_versions where draft_id=h.id order by revision desc limit 1;
 if not found or d.revision is distinct from p_revision then raise exception 'Review revision changed' using errcode='22023';end if;
 manifest:=palma_private.pipeline_manifest(h.source_version_id);
 if manifest is null or manifest#>>'{digests,sha-256}' is distinct from h.document_sha256
 or not exists(select 1 from public.document_versions v join public.resources r on r.workspace_id=v.workspace_id and r.id=v.document_id
 where v.id=h.source_version_id and v.workspace_id=h.workspace_id and v.document_id=h.document_id
 and v.sha256=h.document_sha256 and v.state='ready' and v.mime_type='application/pdf' and r.matter_id=h.matter_id and r.kind='document')
 then raise exception 'Review source unavailable' using errcode='22023';end if;
 return jsonb_build_object('storedText',d.payload_text,'draftDigest',d.digest,'sourceIntegrity',manifest,'creator',h.creator,'signable',false);
end $source$;

create function public.palma_sign_review_publish(p_workspace uuid,p_matter uuid,p_draft uuid,p_revision integer,p_review_text text,p_review_sha256 text) returns jsonb
language plpgsql security definer set search_path='' as $publish$
declare h palma_private.sign_drafts%rowtype; src jsonb; r jsonb; c jsonb; layout jsonb; previous palma_private.sign_preparation_reviews%rowtype;
begin
 select * into h from palma_private.sign_drafts where id=p_draft and workspace_id=p_workspace and matter_id=p_matter;
 if not found then raise exception 'Review source unavailable' using errcode='22023';end if;
 -- Same lock order as draft save. A new draft revision invalidates publication of old input.
 perform pg_advisory_xact_lock(hashtextextended('palma.sign.draft.actor:'||h.creator::text,0));
 perform 1 from public.document_versions v join public.resources d on d.workspace_id=v.workspace_id and d.id=v.document_id
 where v.id=h.source_version_id and d.matter_id=h.matter_id for share of v,d;
 src:=public.palma_sign_review_source(p_workspace,p_matter,p_draft,p_revision);
 if p_review_text is null or octet_length(p_review_text) not between 1 and 1048576
 or p_review_sha256 is distinct from encode(sha256(convert_to(p_review_text,'UTF8')),'hex')
 then raise exception 'Invalid review digest' using errcode='22023';end if;
 r:=p_review_text::jsonb;c:=r->'candidate';layout:=(src->>'storedText')::jsonb->'layout';
 if jsonb_typeof(r) is distinct from 'object'
 or r->>'schema' is distinct from 'palma.sign.preparation-review.v1'
 or r->'signable' is distinct from 'false'::jsonb
 or r->>'draftId' is distinct from h.id::text or r->'draftRevision' is distinct from to_jsonb(p_revision)
 or r->>'draftDigest' is distinct from src->>'draftDigest'
 or r->>'documentId' is distinct from h.document_id::text
 or r->>'sourceVersion' is distinct from h.source_version_id::text
 or r->>'documentSha256' is distinct from h.document_sha256
 or r->'sourceIntegrity' is distinct from src->'sourceIntegrity'
 or coalesce(r->>'geometrySha256','') !~ '^[a-f0-9]{64}$'
 or coalesce(r->>'candidateSha256','') !~ '^[a-f0-9]{64}$'
 or c->>'schema' is distinct from 'palma.sign.envelope.v1'
 or c->>'id' is distinct from h.id::text or c->>'workspaceId' is distinct from h.workspace_id::text
 or c->>'matterId' is distinct from h.matter_id::text or c->>'versionId' is distinct from h.source_version_id::text
 or c->>'documentSha256' is distinct from h.document_sha256
 or c->>'preparedBy' is distinct from h.creator::text or c->'revision' is distinct from to_jsonb(p_revision+1)
 or jsonb_typeof(c->'recipients') is distinct from 'array' or jsonb_typeof(c->'fields') is distinct from 'array'
 or jsonb_typeof(r->'placements') is distinct from 'array' or jsonb_typeof(r->'requiredProfiles') is distinct from 'array'
 then raise exception 'Review scope mismatch' using errcode='22023';end if;
 -- The stored reference must describe the actual saved layout, regardless of JS sort order.
 if jsonb_array_length(c->'recipients')<>jsonb_array_length(layout->'recipients')
 or not((c->'recipients') @> (layout->'recipients') and (layout->'recipients') @> (c->'recipients'))
 or jsonb_array_length(c->'fields')<>jsonb_array_length(layout->'fields')
 or not((c->'fields') @> (layout->'fields') and (layout->'fields') @> (c->'fields'))
 or jsonb_array_length(r->'placements')<>jsonb_array_length(c->'fields')
 or jsonb_array_length(r->'requiredProfiles')<>jsonb_array_length(c->'recipients')
 or exists(select 1 from jsonb_array_elements(c->'fields') f where
 (select count(*) from jsonb_array_elements(r->'placements') p
 where p->>'fieldId'=f->>'id' and p->>'recipientId'=f->>'recipientId'
 and p->'page'=f->'page' and p->>'geometrySha256'=r->>'geometrySha256'
 and p->'signable'='false'::jsonb and p->>'denominator'='1000000000000')<>1)
 or exists(select 1 from jsonb_array_elements(c->'recipients') f where
 (select count(*) from jsonb_array_elements(r->'requiredProfiles') p
 where p->>'recipientId'=f->>'id' and
 ((f->>'profile'='electronic_intent' and p->>'minimumPadesProfile'='none')
 or (f->>'profile' in ('secured_personal','certified_personal') and p->>'minimumPadesProfile' in ('B-B','B-T','B-LT','B-LTA'))))<>1)
 then raise exception 'Review layout mismatch' using errcode='22023';end if;
 perform palma_private.sign_validate_draft(h.workspace_id,h.matter_id,h.document_id,layout);
 select * into previous from palma_private.sign_preparation_reviews where draft_id=h.id and draft_revision=p_revision;
 if found then
  if previous.review_text is distinct from p_review_text or previous.review_sha256 is distinct from p_review_sha256
  then raise exception 'Reference review immutable' using errcode='22023';end if;
  return jsonb_build_object('status','archived_reference','reviewSha256',previous.review_sha256,'replayed',true,'signable',false);
 end if;
 insert into palma_private.sign_preparation_reviews(draft_id,draft_revision,review_text,review_sha256)
 values(h.id,p_revision,p_review_text,p_review_sha256);
 insert into palma_private.outbox(workspace_id,action,object_id) values(h.workspace_id,'sign.review.reference_archived',h.id);
 return jsonb_build_object('status','archived_reference','reviewSha256',p_review_sha256,'replayed',false,'signable',false);
end $publish$;

-- Owner-only reference receipt. Never exposes a draft to a prospective recipient.
create function public.palma_sign_review_read(p_workspace uuid,p_matter uuid,p_draft uuid,p_revision integer) returns jsonb
language plpgsql stable security definer set search_path='' as $read$
declare h palma_private.sign_drafts%rowtype; r palma_private.sign_preparation_reviews%rowtype; current_revision integer; manifest jsonb;
begin
 select * into h from palma_private.sign_drafts where id=p_draft and workspace_id=p_workspace and matter_id=p_matter and creator=palma_private.actor();
 if not found or not palma_private.sign_draft_access(p_workspace,p_matter,h.source_version_id)
 then raise exception 'Access denied' using errcode='42501';end if;
 if p_revision is null or p_revision not between 1 and 1000000 then raise exception 'Invalid revision' using errcode='22023';end if;
 manifest:=palma_private.pipeline_manifest(h.source_version_id);
 if manifest is null or manifest#>>'{digests,sha-256}' is distinct from h.document_sha256 then raise exception 'Source unavailable' using errcode='42501';end if;
 select max(revision) into current_revision from palma_private.sign_draft_versions where draft_id=h.id;
 select * into r from palma_private.sign_preparation_reviews where draft_id=h.id and draft_revision=p_revision;
 if not found then return jsonb_build_object('status','unavailable','draft',h.id,'revision',p_revision,'signable',false);end if;
 if r.review_text::jsonb->'sourceIntegrity' is distinct from manifest then raise exception 'Source changed' using errcode='42501';end if;
 return jsonb_build_object('status','archived_reference','draft',h.id,'revision',p_revision,'superseded',p_revision<>current_revision,
 'reviewText',r.review_text,'reviewSha256',r.review_sha256,'signable',false);
end $read$;
revoke all on function public.palma_sign_review_source(uuid,uuid,uuid,integer),public.palma_sign_review_publish(uuid,uuid,uuid,integer,text,text),public.palma_sign_review_read(uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.palma_sign_review_source(uuid,uuid,uuid,integer),public.palma_sign_review_publish(uuid,uuid,uuid,integer,text,text) to service_role;
grant execute on function public.palma_sign_review_read(uuid,uuid,uuid,integer) to authenticated;
