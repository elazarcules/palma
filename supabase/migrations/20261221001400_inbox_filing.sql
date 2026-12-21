-- Connect C1a.2b: one explicit, same-workspace append from private inbox to existing document.
-- Local trusted worker only. No client access to inbox bytes and no clean attestation.
create table palma_private.inbox_filings (
 id uuid primary key default gen_random_uuid(),
 inbox_id uuid not null unique references palma_private.inbox_items(id),
 version_id uuid not null unique references public.document_versions(id),
 actor_id uuid not null references auth.users(id),
 session_id uuid not null,
 state text not null default 'queued' check(state in ('queued','committed','failed')),
 attempts integer not null default 0 check(attempts between 0 and 3),
 lease_token uuid,
 lease_until timestamptz,
 manifest jsonb,
 created_at timestamptz not null default now(),
 committed_at timestamptz,
 check((lease_token is null)=(lease_until is null)),
 check(state='queued' or lease_token is null),
 check((state='committed')=(manifest is not null and committed_at is not null))
);
alter table palma_private.inbox_filings enable row level security;
revoke all on palma_private.inbox_filings from public,anon,authenticated,service_role;
create index inbox_filing_queue on palma_private.inbox_filings(created_at,id) where state='queued';

-- Explicit-user/session check for worker context. Mirrors current can_share:
-- active participant with sharing authority and no matter/resource denial.
create function palma_private.filing_allowed(p_filing uuid)
returns boolean language sql volatile security definer set search_path='' as $$
 select exists(
 select 1 from palma_private.inbox_filings f
 join palma_private.inbox_items i on i.id=f.inbox_id
 join public.document_versions v on v.id=f.version_id and v.workspace_id=i.workspace_id
 join public.resources r on r.id=v.document_id and r.workspace_id=v.workspace_id
 join public.memberships m on m.workspace_id=i.workspace_id and m.user_id=f.actor_id
 join public.matter_participants p on p.workspace_id=r.workspace_id and p.matter_id=r.matter_id and p.user_id=f.actor_id
 where f.id=p_filing and i.actor_id=f.actor_id and v.uploader_id=f.actor_id
 and i.state='quarantined' and v.state='reserved' and v.upload_expires_at>clock_timestamp()
 and i.expected_bytes=v.expected_bytes and i.mime_type=v.mime_type and r.kind='document'
 and m.active and p.can_share
 and palma_private.live_identity_session(f.actor_id,f.session_id)
 and not exists(select 1 from palma_private.matter_denials d where d.workspace_id=r.workspace_id and d.matter_id=r.matter_id and d.user_id=f.actor_id)
 and not exists(select 1 from palma_private.resource_denials d where d.workspace_id=r.workspace_id and d.resource_id=r.id and d.user_id=f.actor_id))
$$;
revoke all on function palma_private.filing_allowed(uuid) from public,anon,authenticated,service_role;

create or replace function palma_private.can_upload_document(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.document_versions v
 where v.object_path=p_name and v.state='reserved'
 and v.upload_expires_at>statement_timestamp()
 and v.uploader_id=palma_private.actor()
 and palma_private.can_share(v.workspace_id,v.document_id)
 and not exists(select 1 from palma_private.inbox_filings f where f.version_id=v.id))
$$;
create or replace function public.palma_finalize_version(p_version uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare v public.document_versions%rowtype; meta jsonb;
begin
 select * into v from public.document_versions where id=p_version and uploader_id=palma_private.actor() for update;
 if not found or not palma_private.can_share(v.workspace_id,v.document_id) then raise exception 'Access denied' using errcode='42501'; end if;
 if exists(select 1 from palma_private.inbox_filings f where f.version_id=v.id and f.state<>'committed') then raise exception 'Worker-managed filing' using errcode='42501'; end if;
 if v.state='quarantined' then return false; end if;
 if v.state<>'reserved' or v.upload_expires_at<=now() then raise exception 'Reservation unavailable' using errcode='22023'; end if;
 select metadata into meta from storage.objects where bucket_id='palma-documents' and name=v.object_path;
 if not found or meta is null then raise exception 'Upload not found' using errcode='22023'; end if;
 -- Metadata is not malware or MIME verification. The trusted scan worker must inspect bytes.
 if coalesce(meta->>'size','') !~ '^[0-9]{1,8}$' then raise exception 'Invalid upload size' using errcode='22023'; end if;
 if (meta->>'size')::bigint<>v.expected_bytes then raise exception 'Upload size mismatch' using errcode='22023'; end if;
 if meta->>'mimetype' is distinct from v.mime_type then raise exception 'Upload type mismatch' using errcode='22023'; end if;
 update public.document_versions set state='quarantined',finalized_at=now() where id=v.id;
 insert into palma_private.document_jobs(version_id,kind) values(v.id,'scan');
 perform palma_private.record_event(v.workspace_id,'document.version.quarantined',v.id);
 return true;
end $$;


create function public.palma_get_inbox_filing(p_workspace uuid,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare i palma_private.inbox_items%rowtype; f palma_private.inbox_filings%rowtype; v public.document_versions%rowtype; s text;
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 select * into i from palma_private.inbox_items where workspace_id=p_workspace and actor_id=palma_private.actor() and request_id=p_request;
 if not found then raise exception 'Access denied' using errcode='42501'; end if;
 select * into f from palma_private.inbox_filings where inbox_id=i.id;
 if not found then raise exception 'Access denied' using errcode='42501'; end if;
 select * into strict v from public.document_versions where id=f.version_id;
 if v.workspace_id is distinct from p_workspace or not palma_private.can_share(p_workspace,v.document_id)
 then raise exception 'Access denied' using errcode='42501'; end if;
 s:=case
 when f.state='committed' then case
  when v.state='rejected' or exists(select 1 from palma_private.document_jobs j where j.version_id=v.id and j.state='failed') then 'needs_attention'
  when v.state='ready' and exists(select 1 from palma_private.extractions e where e.version_id=v.id) then 'ready_for_review'
  else 'received_processing' end
 when v.upload_expires_at<=clock_timestamp() then 'expired'
 when f.state='failed' or not palma_private.filing_allowed(f.id) then 'needs_attention'
 when f.lease_until>clock_timestamp() then 'copying'
 else 'queued' end;
 return jsonb_build_object('filing',f.id,'item',i.id,'request',i.request_id,'workspace',p_workspace,
 'document',v.document_id,'version',v.id,'number',v.version_no,'state',s,'version_state',v.state,'expires',v.upload_expires_at);
end $$;

create function public.palma_prepare_inbox_filing(p_workspace uuid,p_request uuid,p_document uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare i palma_private.inbox_items%rowtype; f palma_private.inbox_filings%rowtype; v uuid; u uuid:=palma_private.actor();
begin
 if u is null or not palma_private.is_member(p_workspace) or not palma_private.can_share(p_workspace,p_document)
 then raise exception 'Access denied' using errcode='42501'; end if;
 select * into i from palma_private.inbox_items where workspace_id=p_workspace and actor_id=u and request_id=p_request for update;
 if not found or not palma_private.can_share(p_workspace,p_document) then raise exception 'Access denied' using errcode='42501'; end if;
 if i.state<>'quarantined' then raise exception 'Inbox not received' using errcode='22023'; end if;
 select * into f from palma_private.inbox_filings where inbox_id=i.id;
 if found then
  if not exists(select 1 from public.document_versions where id=f.version_id and document_id=p_document and workspace_id=p_workspace)
  then raise exception 'Filing target changed' using errcode='22023'; end if;
  return public.palma_get_inbox_filing(p_workspace,p_request);
 end if;
 select x.version_id into strict v from public.palma_reserve_version(p_workspace,p_document,i.mime_type,i.expected_bytes) x;
 insert into palma_private.inbox_filings(inbox_id,version_id,actor_id,session_id)
 values(i.id,v,u,(auth.jwt()->>'session_id')::uuid);
 perform palma_private.record_event(p_workspace,'inbox.filing.requested',v);
 return public.palma_get_inbox_filing(p_workspace,p_request);
end $$;

create function public.palma_claim_inbox_filing()
returns jsonb language plpgsql security definer set search_path='' as $$
declare f palma_private.inbox_filings%rowtype; i palma_private.inbox_items%rowtype; v public.document_versions%rowtype;
begin
 update palma_private.inbox_filings set state='failed',lease_token=null,lease_until=null
 where state='queued' and attempts>=3 and lease_until<=clock_timestamp();
 select q.* into f from palma_private.inbox_filings q
 where q.state='queued' and q.attempts<3 and (q.lease_until is null or q.lease_until<=clock_timestamp())
 and palma_private.filing_allowed(q.id)
 order by q.created_at,q.id limit 1 for update of q skip locked;
 if not found then return null; end if;
 if not palma_private.filing_allowed(f.id) then return null; end if;
 update palma_private.inbox_filings set attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '5 minutes' where id=f.id returning * into f;
 select * into strict i from palma_private.inbox_items where id=f.inbox_id;
 select * into strict v from public.document_versions where id=f.version_id;
 return jsonb_build_object('filing',f.id,'lease',f.lease_token,'item',i.id,'actor',f.actor_id,
 'workspace',i.workspace_id,'document',v.document_id,'version',v.id,
 'source_path',i.object_path,'destination_path',v.object_path,'mime',i.mime_type,'bytes',i.expected_bytes);
end $$;

create function public.palma_commit_inbox_filing(p_filing uuid,p_lease uuid,p_manifest jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare f palma_private.inbox_filings%rowtype; i palma_private.inbox_items%rowtype; v public.document_versions%rowtype; b text; path text; meta jsonb;
begin
 select * into f from palma_private.inbox_filings where id=p_filing for update;
 if not found or f.state<>'queued' or p_lease is null or f.lease_token is distinct from p_lease or f.lease_until<=clock_timestamp()
 or not palma_private.filing_allowed(f.id) then raise exception 'Filing unavailable' using errcode='42501'; end if;
 select * into strict i from palma_private.inbox_items where id=f.inbox_id for update;
 select * into strict v from public.document_versions where id=f.version_id for update;
 if not palma_private.filing_allowed(f.id) then raise exception 'Filing unavailable' using errcode='42501'; end if;
 if p_manifest is null or octet_length(p_manifest::text)>1024
 or p_manifest->>'policy' is distinct from 'palma.integrity.v1'
 or p_manifest->'source_bytes' is distinct from to_jsonb(v.expected_bytes)
 or coalesce(p_manifest->'digests'->>'sha-256','') !~ '^[0-9a-f]{64}$'
 or coalesce(p_manifest->'digests'->>'sha-512','') !~ '^[0-9a-f]{128}$'
 or coalesce(p_manifest->'digests'->>'sha3-512','') !~ '^[0-9a-f]{128}$'
 or p_manifest is distinct from jsonb_build_object('policy','palma.integrity.v1','source_bytes',v.expected_bytes,'digests',
 jsonb_build_object('sha-256',p_manifest->'digests'->>'sha-256','sha-512',p_manifest->'digests'->>'sha-512','sha3-512',p_manifest->'digests'->>'sha3-512'))
 then raise exception 'Invalid copy manifest' using errcode='22023'; end if;
 for b,path in select 'palma-inbox',i.object_path union all select 'palma-documents',v.object_path loop
  select metadata into meta from storage.objects where bucket_id=b and name=path;
  if not found or meta is null or coalesce(meta->>'size','') !~ '^[0-9]{1,8}$'
  then raise exception 'Missing copy' using errcode='22023'; end if;
  if (meta->>'size')::bigint<>v.expected_bytes or meta->>'mimetype' is distinct from v.mime_type
  then raise exception 'Copy metadata mismatch' using errcode='22023'; end if;
 end loop;
 -- Trusted copy worker verifies both byte streams. This is not a clean attestation.
 -- Quarantine, provenance, scan job and target audit commit together.
 update palma_private.inbox_filings set state='committed',manifest=p_manifest,committed_at=now(),lease_token=null,lease_until=null where id=f.id;
 update public.document_versions set state='quarantined',finalized_at=now() where id=v.id;
 insert into palma_private.document_jobs(version_id,kind) values(v.id,'scan');
 insert into palma_private.audit_events(workspace_id,actor,action,object_id) values(v.workspace_id,f.actor_id,'inbox.filing.quarantined',v.id);
 insert into palma_private.outbox(workspace_id,action,object_id) values(v.workspace_id,'document.version.quarantined',v.id);
 return true;
end $$;

create function public.palma_fail_inbox_filing(p_filing uuid,p_lease uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update palma_private.inbox_filings set state=case when attempts>=3 then 'failed' else 'queued' end,lease_token=null,lease_until=null
 where id=p_filing and state='queued' and p_lease is not null and lease_token=p_lease and lease_until>clock_timestamp();
 if not found then raise exception 'Filing unavailable' using errcode='42501'; end if;
 return true;
end $$;
revoke all on function public.palma_prepare_inbox_filing(uuid,uuid,uuid),public.palma_get_inbox_filing(uuid,uuid),
 public.palma_claim_inbox_filing(),public.palma_commit_inbox_filing(uuid,uuid,jsonb),public.palma_fail_inbox_filing(uuid,uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.palma_prepare_inbox_filing(uuid,uuid,uuid),public.palma_get_inbox_filing(uuid,uuid) to authenticated;
grant execute on function public.palma_claim_inbox_filing(),public.palma_commit_inbox_filing(uuid,uuid,jsonb),
 public.palma_fail_inbox_filing(uuid,uuid) to service_role;

create or replace function public.palma_finish_processing(p_job uuid,p_lease uuid,p_payload jsonb,p_artifact_sha256 text)
returns boolean language plpgsql security definer set search_path='' as $$
declare j palma_private.document_jobs%rowtype; v public.document_versions%rowtype; dig jsonb;
begin
 select * into j from palma_private.document_jobs where id=p_job for update;
 if not found or j.kind<>'scan' or j.state<>'queued' or p_lease is null
 or j.lease_token is distinct from p_lease or j.lease_until<=clock_timestamp()
 then raise exception 'Processing lease unavailable' using errcode='42501'; end if;
 select * into strict v from public.document_versions where id=j.version_id for update;
 if v.state<>'quarantined' then raise exception 'Source unavailable' using errcode='22023'; end if;
 if p_payload is null or octet_length(p_payload::text)>6291456
 or p_payload->>'schema' is distinct from 'palma.extraction.v2'
 or p_payload->>'mime' is distinct from v.mime_type
 or p_payload->'source_bytes' is distinct from to_jsonb(v.expected_bytes)
 or p_payload->'integrity'->>'policy' is distinct from 'palma.integrity.v1'
 then raise exception 'Invalid processing artifact' using errcode='22023'; end if;
 if exists(select 1 from palma_private.inbox_filings f where f.version_id=v.id and (f.state<>'committed' or f.manifest is distinct from p_payload->'integrity')) then raise exception 'Filing source integrity mismatch' using errcode='22023'; end if;
 dig:=p_payload->'integrity'->'digests';
 -- Clear lease before the existing scan RPC transitions the scan job to completed.
 -- Both operations, including artifact validation and outbox, share this transaction.
 update palma_private.document_jobs set lease_token=null,lease_until=null where id=j.id;
 if not public.palma_record_scan_v2(v.id,true,dig->>'sha-256',dig->>'sha-512',dig->>'sha3-512',v.expected_bytes,v.mime_type)
 then raise exception 'Scan attestation failed' using errcode='22023'; end if;
 if not public.palma_publish_extraction(v.id,p_payload,p_artifact_sha256)
 then raise exception 'Extraction publication failed' using errcode='22023'; end if;
 return true;
end $$;

