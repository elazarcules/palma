-- Connect C1a.4a: explicit, local original-copy export authorization.
-- Existing participant Storage read policy remains unchanged; not universal DLP.
create function public.palma_preview_original_export(p_workspace uuid,p_version uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v public.document_versions%rowtype; m jsonb;
begin
 select * into v from public.document_versions where id=p_version and workspace_id=p_workspace and state='ready';
 if not found or palma_private.actor() is null
 or not palma_private.can_share(p_workspace,v.document_id)
 or not palma_private.can_read_document_bytes(p_workspace,v.document_id)
 then raise exception 'Access denied' using errcode='42501'; end if;
 m:=palma_private.pipeline_manifest(v.id);
 if m is null or not exists(select 1 from palma_private.extractions e where e.version_id=v.id and e.payload->'integrity'=m)
 then raise exception 'Export unavailable' using errcode='42501'; end if;
 return jsonb_build_object('workspace',v.workspace_id,'document',v.document_id,'version',v.id,
 'number',v.version_no,'mime',v.mime_type,'bytes',v.expected_bytes,'integrity',m);
end $$;

-- Recheck exact immutable version and manifest immediately before gateway releases bytes.
-- Audit is an authorization event, not proof of download or external delivery.
create function public.palma_authorize_original_export(p_workspace uuid,p_version uuid,p_manifest jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r jsonb;
begin
 r:=public.palma_preview_original_export(p_workspace,p_version);
 if p_manifest is distinct from r->'integrity' then raise exception 'Export preview changed' using errcode='22023'; end if;
 insert into palma_private.audit_events(workspace_id,actor,action,object_id)
 values(p_workspace,palma_private.actor(),'document.original_export.authorized',p_version);
 return r;
end $$;
revoke all on function public.palma_preview_original_export(uuid,uuid),public.palma_authorize_original_export(uuid,uuid,jsonb)
 from public,anon,authenticated,service_role;
grant execute on function public.palma_preview_original_export(uuid,uuid),public.palma_authorize_original_export(uuid,uuid,jsonb) to authenticated;
