-- Owner acknowledgment of a reference review, NOT legal approval or preparation.
create table palma_private.sign_review_acknowledgments (
 draft_id uuid not null, draft_revision integer not null,
 review_sha256 text not null check(review_sha256 ~ '^[a-f0-9]{64}$'),
 actor uuid not null references auth.users(id),
 acknowledged_at timestamptz not null default clock_timestamp(),
 primary key(draft_id,draft_revision),
 foreign key(draft_id,draft_revision) references palma_private.sign_preparation_reviews(draft_id,draft_revision)
);
alter table palma_private.sign_review_acknowledgments enable row level security;
revoke all on palma_private.sign_review_acknowledgments from public,anon,authenticated,service_role;
create trigger immutable before update or delete on palma_private.sign_review_acknowledgments for each row execute function palma_private.sign_draft_immutable();

create function public.palma_sign_review_checkpoint(p_workspace uuid,p_matter uuid,p_draft uuid,p_revision integer) returns jsonb
language plpgsql stable security definer set search_path='' as $checkpoint$
declare r jsonb; a palma_private.sign_review_acknowledgments%rowtype; expiry text; state text;
begin
 r:=public.palma_sign_review_read(p_workspace,p_matter,p_draft,p_revision);
 if r->>'status'='unavailable' then
  return jsonb_build_object('status','unavailable','draft',p_draft,'revision',p_revision,'acknowledged',false,'signable',false,'sendable',false);
 end if;
 expiry:=((r->>'reviewText')::jsonb)#>>'{candidate,expiresAt}';
 if coalesce(expiry,'') !~ '^[0-9]{1,16}$' or expiry::numeric>9007199254740991 then
  raise exception 'Invalid reference expiry' using errcode='22023';end if;
 select * into a from palma_private.sign_review_acknowledgments where draft_id=p_draft and draft_revision=p_revision;
 if found and (a.review_sha256 is distinct from r->>'reviewSha256' or a.actor is distinct from palma_private.actor())
 then raise exception 'Checkpoint mismatch' using errcode='42501';end if;
 state:=case when r->'superseded'='true'::jsonb then 'superseded'
 when expiry::numeric<=extract(epoch from statement_timestamp())*1000 then 'expired'
 when a.actor is not null then 'acknowledged_reference' else 'awaiting_owner_review' end;
 return jsonb_build_object('status',state,'draft',p_draft,'revision',p_revision,'reviewSha256',r->>'reviewSha256',
 'acknowledged',a.actor is not null,'acknowledgedAt',a.acknowledged_at,'signable',false,'sendable',false);
end $checkpoint$;

create function public.palma_sign_review_acknowledge(p_workspace uuid,p_matter uuid,p_draft uuid,p_revision integer,p_review_sha256 text,p_confirmation text) returns jsonb
language plpgsql security definer set search_path='' as $ack$
declare u uuid:=palma_private.actor(); h palma_private.sign_drafts%rowtype; r jsonb; old palma_private.sign_review_acknowledgments%rowtype; expiry text;
begin
 if u is null then raise exception 'Access denied' using errcode='42501';end if;
 if p_confirmation is distinct from 'reference-review-only-v1' or coalesce(p_review_sha256,'') !~ '^[a-f0-9]{64}$'
 then raise exception 'Explicit reference confirmation required' using errcode='22023';end if;
 select * into h from palma_private.sign_drafts where id=p_draft and workspace_id=p_workspace and matter_id=p_matter and creator=u;
 if not found or not palma_private.sign_draft_access(p_workspace,p_matter,h.source_version_id)
 then raise exception 'Access denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('palma.sign.draft.actor:'||u::text,0));
 perform 1 from public.document_versions v join public.resources d on d.workspace_id=v.workspace_id and d.id=v.document_id
 where v.id=h.source_version_id and d.matter_id=h.matter_id for share of v,d;
 r:=public.palma_sign_review_read(p_workspace,p_matter,p_draft,p_revision);
 if palma_private.actor() is distinct from u then raise exception 'Access denied' using errcode='42501';end if;
 if r->>'status' is distinct from 'archived_reference' or r->'superseded' is distinct from 'false'::jsonb
 or r->>'reviewSha256' is distinct from p_review_sha256 then raise exception 'Reference changed' using errcode='22023';end if;
 expiry:=((r->>'reviewText')::jsonb)#>>'{candidate,expiresAt}';
 if coalesce(expiry,'') !~ '^[0-9]{1,16}$' or expiry::numeric>9007199254740991
 or expiry::numeric<=extract(epoch from clock_timestamp())*1000 then raise exception 'Reference expired or invalid' using errcode='22023';end if;
 perform palma_private.sign_validate_draft(h.workspace_id,h.matter_id,h.document_id,
 (select payload_text::jsonb->'layout' from palma_private.sign_draft_versions where draft_id=h.id and revision=p_revision));
 select * into old from palma_private.sign_review_acknowledgments where draft_id=h.id and draft_revision=p_revision;
 if found then
  if old.actor is distinct from u or old.review_sha256 is distinct from p_review_sha256 then raise exception 'Checkpoint mismatch' using errcode='42501';end if;
  return jsonb_build_object('status','acknowledged_reference','draft',h.id,'revision',p_revision,'reviewSha256',old.review_sha256,'replayed',true,'signable',false,'sendable',false);
 end if;
 insert into palma_private.sign_review_acknowledgments(draft_id,draft_revision,review_sha256,actor)
 values(h.id,p_revision,p_review_sha256,u);
 perform palma_private.record_event(h.workspace_id,'sign.review.reference_acknowledged',h.id);
 return jsonb_build_object('status','acknowledged_reference','draft',h.id,'revision',p_revision,'reviewSha256',p_review_sha256,'replayed',false,'signable',false,'sendable',false);
end $ack$;
revoke all on function public.palma_sign_review_checkpoint(uuid,uuid,uuid,integer),public.palma_sign_review_acknowledge(uuid,uuid,uuid,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.palma_sign_review_checkpoint(uuid,uuid,uuid,integer),public.palma_sign_review_acknowledge(uuid,uuid,uuid,integer,text,text) to authenticated;
