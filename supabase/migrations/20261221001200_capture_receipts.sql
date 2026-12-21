-- Connect C1a.1: durable, actor-scoped receipt for an explicitly selected existing document.
-- No unfiled inbox, native adapter, external export or alternate Storage policy.
create table palma_private.capture_receipts (
 workspace_id uuid not null references public.workspaces(id),
 actor_id uuid not null references auth.users(id),
 request_id uuid not null,
 version_id uuid not null unique references public.document_versions(id),
 created_at timestamptz not null default now(),
 primary key(workspace_id,actor_id,request_id)
);
alter table palma_private.capture_receipts enable row level security;
revoke all on palma_private.capture_receipts from public,anon,authenticated,service_role;

-- Derive state from the existing authoritative version and jobs, not a client assertion.
create function palma_private.capture_receipt(p_workspace uuid,p_request uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v public.document_versions%rowtype; c palma_private.capture_receipts%rowtype; s text;
begin
 select * into c from palma_private.capture_receipts
 where workspace_id=p_workspace and actor_id=palma_private.actor() and request_id=p_request;
 if not found then raise exception 'Access denied' using errcode='42501'; end if;
 select * into strict v from public.document_versions where id=c.version_id;
 if v.workspace_id is distinct from p_workspace or v.uploader_id is distinct from c.actor_id
 or not palma_private.can_share(p_workspace,v.document_id)
 then raise exception 'Access denied' using errcode='42501'; end if;
 s:=case
 when v.state='reserved' and v.upload_expires_at<=statement_timestamp() then 'expired'
 when v.state='reserved' then 'awaiting_upload'
 when v.state='rejected' then 'needs_attention'
 when exists(select 1 from palma_private.document_jobs j where j.version_id=v.id and j.state='failed') then 'needs_attention'
 when v.state='ready' and exists(select 1 from palma_private.extractions e where e.version_id=v.id) then 'ready_for_review'
 else 'received_processing' end;
 return jsonb_build_object('request',c.request_id,'workspace',c.workspace_id,'document',v.document_id,
 'version',v.id,'number',v.version_no,'mime',v.mime_type,'bytes',v.expected_bytes,
 'state',s,'version_state',v.state,'expires',v.upload_expires_at,'created_at',c.created_at);
end $$;
revoke all on function palma_private.capture_receipt(uuid,uuid) from public,anon,authenticated,service_role;

create function public.palma_prepare_capture(p_workspace uuid,p_document uuid,p_request uuid,p_mime text,p_bytes bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); c palma_private.capture_receipts%rowtype; v public.document_versions%rowtype; reserved uuid;
begin
 if u is null or not palma_private.can_share(p_workspace,p_document)
 then raise exception 'Access denied' using errcode='42501'; end if;
 if p_request is null or p_bytes is null or p_bytes not between 1 and 26214400 or p_mime is null
 or p_mime not in ('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png')
 then raise exception 'Invalid capture metadata' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('capture:'||p_workspace::text||':'||u::text||':'||p_request::text,0));
 select * into c from palma_private.capture_receipts where workspace_id=p_workspace and actor_id=u and request_id=p_request;
 if found then
  select * into strict v from public.document_versions where id=c.version_id;
  if not palma_private.can_share(p_workspace,v.document_id) then raise exception 'Access denied' using errcode='42501'; end if;
  if v.document_id is distinct from p_document or v.mime_type is distinct from p_mime or v.expected_bytes is distinct from p_bytes
  then raise exception 'Capture metadata changed' using errcode='22023'; end if;
  return palma_private.capture_receipt(p_workspace,p_request);
 end if;
 select x.version_id into strict reserved from public.palma_reserve_version(p_workspace,p_document,p_mime,p_bytes) x;
 insert into palma_private.capture_receipts(workspace_id,actor_id,request_id,version_id)
 values(p_workspace,u,p_request,reserved);
 perform palma_private.record_event(p_workspace,'capture.prepared',reserved);
 return palma_private.capture_receipt(p_workspace,p_request);
end $$;

create function public.palma_get_capture(p_workspace uuid,p_request uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select palma_private.capture_receipt(p_workspace,p_request)
$$;

create function public.palma_finish_capture(p_workspace uuid,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r jsonb; v public.document_versions%rowtype;
begin
 r:=palma_private.capture_receipt(p_workspace,p_request);
 select * into strict v from public.document_versions where id=(r->>'version')::uuid for update;
 -- Recheck on current authorization. The existing finalizer checks owner, state,
 -- object metadata and ACL and queues a scan in the same transaction.
 r:=palma_private.capture_receipt(p_workspace,p_request);
 if v.state='reserved' and v.upload_expires_at>clock_timestamp() then
  perform public.palma_finalize_version(v.id);
 end if;
 -- Repeated calls after quarantine, ready, rejection or expiry report truthfully.
 return palma_private.capture_receipt(p_workspace,p_request);
end $$;

create function public.palma_list_captures(p_workspace uuid)
returns setof jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 return query
 select palma_private.capture_receipt(p_workspace,c.request_id)
 from palma_private.capture_receipts c join public.document_versions v on v.id=c.version_id
 where c.workspace_id=p_workspace and c.actor_id=palma_private.actor()
 and v.workspace_id=p_workspace and v.uploader_id=c.actor_id and palma_private.can_share(p_workspace,v.document_id)
 order by c.created_at desc,c.request_id desc limit 50;
end $$;
revoke all on function public.palma_prepare_capture(uuid,uuid,uuid,text,bigint),public.palma_get_capture(uuid,uuid),
 public.palma_finish_capture(uuid,uuid),public.palma_list_captures(uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_prepare_capture(uuid,uuid,uuid,text,bigint),public.palma_get_capture(uuid,uuid),
 public.palma_finish_capture(uuid,uuid),public.palma_list_captures(uuid) to authenticated;
