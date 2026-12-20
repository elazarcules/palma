-- Document Intelligence 3.2a: immutable version metadata and quarantine.
-- No OCR engine, malware scanner or production storage credentials are included.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('palma-documents','palma-documents',false,26214400,
 array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png']);

create table public.document_versions (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 document_id uuid not null,
 version_no integer not null check(version_no>0),
 uploader_id uuid not null references auth.users(id),
 object_path text not null unique,
 mime_type text not null check(mime_type in ('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png')),
 expected_bytes bigint not null check(expected_bytes between 1 and 26214400),
 upload_expires_at timestamptz not null,
 state text not null default 'reserved' check(state in ('reserved','quarantined','ready','rejected')),
 sha256 text check(sha256 ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now(),
 finalized_at timestamptz,
 unique(document_id,version_no),
 foreign key(workspace_id,document_id) references public.resources(workspace_id,id),
 check((state='ready' and sha256 is not null) or (state<>'ready' and sha256 is null)),
 check((state='reserved' and finalized_at is null) or (state<>'reserved' and finalized_at is not null))
);
create index document_versions_workspace_doc on public.document_versions(workspace_id,document_id);
alter table public.document_versions enable row level security;
revoke all on public.document_versions from public,anon,authenticated;
grant select on public.document_versions to authenticated;

create table palma_private.document_jobs (
 id uuid primary key default gen_random_uuid(),
 version_id uuid not null references public.document_versions(id),
 kind text not null check(kind in ('scan','extract')),
 state text not null default 'queued' check(state in ('queued','completed','failed')),
 created_at timestamptz not null default now(),
 finished_at timestamptz,
 unique(version_id,kind)
);
alter table palma_private.document_jobs enable row level security;
revoke all on palma_private.document_jobs from public,anon,authenticated;

-- v3.2a deliberately restricts file bytes to active matter participants.
-- Guests with metadata grants cannot download until distinct download permissions exist.
create function palma_private.can_read_document_bytes(p_workspace uuid,p_document uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.resources r
 where r.workspace_id=p_workspace and r.id=p_document and r.kind='document'
 and palma_private.is_participant(r.workspace_id,r.matter_id)
 and palma_private.can_resource(r.workspace_id,r.id,'read'))
$$;
create function palma_private.can_upload_document(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.document_versions v
 where v.object_path=p_name and v.state='reserved'
 and v.upload_expires_at>statement_timestamp()
 and v.uploader_id=palma_private.actor()
 and palma_private.can_share(v.workspace_id,v.document_id))
$$;
create function palma_private.can_download_document(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.document_versions v
 where v.object_path=p_name and v.state='ready'
 and palma_private.can_read_document_bytes(v.workspace_id,v.document_id))
$$;
revoke all on function palma_private.can_read_document_bytes(uuid,uuid),palma_private.can_upload_document(text),palma_private.can_download_document(text) from public,anon,authenticated;
grant execute on function palma_private.can_read_document_bytes(uuid,uuid),palma_private.can_upload_document(text),palma_private.can_download_document(text) to authenticated;
create policy document_version_participant_read on public.document_versions for select to authenticated
using(palma_private.can_read_document_bytes(workspace_id,document_id));

-- Defense in depth: restrictive policy caps any other permissive policy for this bucket.
create policy palma_object_select_guard on storage.objects as restrictive for select to public
using(bucket_id<>'palma-documents' or case when current_user='authenticated' then palma_private.can_download_document(name) else false end);
create policy palma_object_insert_guard on storage.objects as restrictive for insert to public
with check(bucket_id<>'palma-documents' or case when current_user='authenticated' then palma_private.can_upload_document(name) else false end);
create policy palma_object_update_guard on storage.objects as restrictive for update to public
using(bucket_id<>'palma-documents') with check(bucket_id<>'palma-documents');
create policy palma_object_delete_guard on storage.objects as restrictive for delete to public
using(bucket_id<>'palma-documents');
create policy palma_object_read on storage.objects for select to authenticated
using(bucket_id='palma-documents' and palma_private.can_download_document(name));
create policy palma_object_upload on storage.objects for insert to authenticated
with check(bucket_id='palma-documents' and palma_private.can_upload_document(name));

create function public.palma_reserve_version(p_workspace uuid,p_document uuid,p_mime text,p_bytes bigint)
returns table(version_id uuid,object_path text,version_no integer,expires_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare v_id uuid:=gen_random_uuid(); n integer; p text; exp timestamptz:=now()+interval '15 minutes';
begin
 if not palma_private.can_share(p_workspace,p_document) then raise exception 'Access denied' using errcode='42501'; end if;
 perform 1 from public.resources where workspace_id=p_workspace and id=p_document and kind='document' for update;
 if not found then raise exception 'Access denied' using errcode='42501'; end if;
 if not palma_private.can_share(p_workspace,p_document) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_bytes is null or p_bytes not between 1 and 26214400 or p_mime is null or p_mime not in
 ('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png')
 then raise exception 'Unsupported file' using errcode='22023'; end if;
 select coalesce(max(v.version_no),0)+1 into n from public.document_versions v where v.document_id=p_document;
 p:=p_workspace::text||'/'||p_document::text||'/'||v_id::text;
 insert into public.document_versions(id,workspace_id,document_id,version_no,uploader_id,object_path,mime_type,expected_bytes,upload_expires_at)
 values(v_id,p_workspace,p_document,n,palma_private.actor(),p,p_mime,p_bytes,exp);
 perform palma_private.record_event(p_workspace,'document.version.reserved',v_id);
 return query select v_id,p,n,exp;
end $$;

create function public.palma_finalize_version(p_version uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare v public.document_versions%rowtype; meta jsonb;
begin
 select * into v from public.document_versions where id=p_version and uploader_id=palma_private.actor() for update;
 if not found or not palma_private.can_share(v.workspace_id,v.document_id) then raise exception 'Access denied' using errcode='42501'; end if;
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

-- Trusted worker boundary ONLY. No scanner is included; do not call this based on
-- user claims or MIME metadata. A service must inspect the exact immutable bytes,
-- verify format, scan malware, hash bytes, enforce size, and then attest.
create function public.palma_record_scan(p_version uuid,p_clean boolean,p_sha256 text,p_bytes bigint,p_mime text)
returns boolean language plpgsql security definer set search_path='' as $$
declare v public.document_versions%rowtype;
begin
 select * into v from public.document_versions where id=p_version for update;
 if not found or v.state<>'quarantined' then raise exception 'Version not quarantined' using errcode='22023'; end if;
 if p_clean is null then raise exception 'Scan result required' using errcode='22023'; end if;
 if p_clean and (p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' or p_bytes is distinct from v.expected_bytes or p_mime is distinct from v.mime_type) then
 raise exception 'Invalid scan attestation' using errcode='22023'; end if;
 update public.document_versions set state=case when p_clean then 'ready' else 'rejected' end,
 sha256=case when p_clean then p_sha256 else null end where id=v.id;
 update palma_private.document_jobs set state=case when p_clean then 'completed' else 'failed' end,finished_at=now() where version_id=v.id and kind='scan';
 if p_clean then insert into palma_private.document_jobs(version_id,kind) values(v.id,'extract'); end if;
 insert into palma_private.outbox(workspace_id,action,object_id) values(v.workspace_id,case when p_clean then 'document.version.ready' else 'document.version.rejected' end,v.id);
 return p_clean;
end $$;
revoke all on function public.palma_reserve_version(uuid,uuid,text,bigint),public.palma_finalize_version(uuid),public.palma_record_scan(uuid,boolean,text,bigint,text) from public,anon,authenticated;
grant execute on function public.palma_reserve_version(uuid,uuid,text,bigint),public.palma_finalize_version(uuid) to authenticated;
grant execute on function public.palma_record_scan(uuid,boolean,text,bigint,text) to service_role;
