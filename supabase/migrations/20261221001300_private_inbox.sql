-- Connect C1a.2a: uploader-private UNFILED quarantine, not a matter or a ready document.
-- No reads of staged bytes by clients; no scan attestation, filing or export in this slice.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('palma-inbox','palma-inbox',false,26214400,
 array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png']);

create table palma_private.inbox_items (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 actor_id uuid not null,
 request_id uuid not null,
 label text not null check(length(label) between 1 and 240),
 mime_type text not null check(mime_type in ('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png')),
 expected_bytes bigint not null check(expected_bytes between 1 and 26214400),
 object_path text not null unique,
 upload_expires_at timestamptz not null,
 state text not null default 'reserved' check(state in ('reserved','quarantined')),
 created_at timestamptz not null default now(),
 finalized_at timestamptz,
 foreign key(workspace_id,actor_id) references public.memberships(workspace_id,user_id),
 unique(workspace_id,actor_id,request_id),
 check(object_path=workspace_id::text||'/'||actor_id::text||'/'||id::text),
 check((state='reserved')=(finalized_at is null))
);
alter table palma_private.inbox_items enable row level security;
revoke all on palma_private.inbox_items from public,anon,authenticated,service_role;

create function palma_private.can_upload_inbox(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from palma_private.inbox_items i
 where i.object_path=p_name and i.actor_id=palma_private.actor()
 and palma_private.is_member(i.workspace_id)
 and i.state='reserved' and i.upload_expires_at>statement_timestamp())
$$;
revoke all on function palma_private.can_upload_inbox(text) from public,anon,authenticated,service_role;
grant execute on function palma_private.can_upload_inbox(text) to authenticated;

-- Restrictive bucket guards protect against other permissive Storage policies.
create policy palma_inbox_select_guard on storage.objects as restrictive for select to public
 using(bucket_id<>'palma-inbox');
create policy palma_inbox_insert_guard on storage.objects as restrictive for insert to public
 with check(bucket_id<>'palma-inbox' or case when current_user='authenticated' then palma_private.can_upload_inbox(name) else false end);
create policy palma_inbox_update_guard on storage.objects as restrictive for update to public
 using(bucket_id<>'palma-inbox') with check(bucket_id<>'palma-inbox');
create policy palma_inbox_delete_guard on storage.objects as restrictive for delete to public
 using(bucket_id<>'palma-inbox');
create policy palma_inbox_upload on storage.objects for insert to authenticated
 with check(bucket_id='palma-inbox' and palma_private.can_upload_inbox(name));

create function palma_private.inbox_receipt(p_workspace uuid,p_request uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare i palma_private.inbox_items%rowtype;
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 select * into i from palma_private.inbox_items where workspace_id=p_workspace
 and actor_id=palma_private.actor() and request_id=p_request;
 if not found then raise exception 'Access denied' using errcode='42501'; end if;
 return jsonb_build_object('item',i.id,'workspace',i.workspace_id,'request',i.request_id,
 'label',i.label,'mime',i.mime_type,'bytes',i.expected_bytes,'expires',i.upload_expires_at,
 'created_at',i.created_at,'state',case when i.state='quarantined' then 'received_quarantined'
 when i.upload_expires_at<=statement_timestamp() then 'expired' else 'awaiting_upload' end);
end $$;
revoke all on function palma_private.inbox_receipt(uuid,uuid) from public,anon,authenticated,service_role;

create function public.palma_prepare_inbox(p_workspace uuid,p_request uuid,p_label text,p_mime text,p_bytes bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); i palma_private.inbox_items%rowtype; item_id uuid:=gen_random_uuid();
 l text:=btrim(p_label);
begin
 if u is null or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_request is null or l is null or length(l) not between 1 and 240 or l ~ '[[:cntrl:]]'
 or position('/' in l)>0 or position(chr(92) in l)>0
 or p_bytes is null or p_bytes not between 1 and 26214400
 or p_mime is null or p_mime not in ('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png')
 then raise exception 'Invalid inbox metadata' using errcode='22023'; end if;
 -- One lock per actor/workspace also serializes quota checks.
 perform pg_advisory_xact_lock(hashtextextended('inbox:'||p_workspace::text||':'||u::text,0));
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 select * into i from palma_private.inbox_items where workspace_id=p_workspace and actor_id=u and request_id=p_request;
 if found then
  if i.label is distinct from l or i.mime_type is distinct from p_mime or i.expected_bytes is distinct from p_bytes
  then raise exception 'Inbox metadata changed' using errcode='22023'; end if;
  return palma_private.inbox_receipt(p_workspace,p_request);
 end if;
 -- Conservative reference quota includes expired reservations until safe cleanup exists.
 if (select count(*)>=50 or coalesce(sum(expected_bytes),0)+p_bytes>262144000
     from palma_private.inbox_items where workspace_id=p_workspace and actor_id=u)
 then raise exception 'Inbox staging quota reached' using errcode='22023'; end if;
 insert into palma_private.inbox_items(id,workspace_id,actor_id,request_id,label,mime_type,expected_bytes,object_path,upload_expires_at)
 values(item_id,p_workspace,u,p_request,l,p_mime,p_bytes,p_workspace::text||'/'||u::text||'/'||item_id::text,now()+interval '15 minutes');
 -- Private staging never emits a workspace-wide outbox event. IDs only, no label.
 insert into palma_private.audit_events(workspace_id,actor,action,object_id) values(p_workspace,u,'inbox.prepared',item_id);
 return palma_private.inbox_receipt(p_workspace,p_request);
end $$;

create function public.palma_get_inbox(p_workspace uuid,p_request uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select palma_private.inbox_receipt(p_workspace,p_request)
$$;

create function public.palma_list_inbox(p_workspace uuid)
returns setof jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 return query select palma_private.inbox_receipt(p_workspace,i.request_id)
 from palma_private.inbox_items i where i.workspace_id=p_workspace and i.actor_id=palma_private.actor()
 order by i.created_at desc,i.id desc limit 50;
end $$;

create function public.palma_finish_inbox(p_workspace uuid,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare i palma_private.inbox_items%rowtype; meta jsonb; u uuid:=palma_private.actor();
begin
 if u is null or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 select * into i from palma_private.inbox_items where workspace_id=p_workspace and actor_id=u and request_id=p_request for update;
 if not found or not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 if i.state='quarantined' or i.upload_expires_at<=clock_timestamp() then return palma_private.inbox_receipt(p_workspace,p_request); end if;
 select metadata into meta from storage.objects where bucket_id='palma-inbox' and name=i.object_path;
 if not found or meta is null or coalesce(meta->>'size','') !~ '^[0-9]{1,8}$'
 then raise exception 'Upload unavailable' using errcode='22023'; end if;
 if (meta->>'size')::bigint<>i.expected_bytes or meta->>'mimetype' is distinct from i.mime_type
 then raise exception 'Upload metadata mismatch' using errcode='22023'; end if;
 -- Receipt acknowledges matching Storage metadata ONLY; no ready or scan job claim.
 update palma_private.inbox_items set state='quarantined',finalized_at=now() where id=i.id;
 insert into palma_private.audit_events(workspace_id,actor,action,object_id) values(p_workspace,u,'inbox.quarantined',i.id);
 return palma_private.inbox_receipt(p_workspace,p_request);
end $$;
revoke all on function public.palma_prepare_inbox(uuid,uuid,text,text,bigint),public.palma_get_inbox(uuid,uuid),
 public.palma_list_inbox(uuid),public.palma_finish_inbox(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_prepare_inbox(uuid,uuid,text,text,bigint),public.palma_get_inbox(uuid,uuid),
 public.palma_list_inbox(uuid),public.palma_finish_inbox(uuid,uuid) to authenticated;
