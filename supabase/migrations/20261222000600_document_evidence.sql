-- Read-only provenance projection; no document text, storage path or other case content.
-- Times come from existing records, never inferred as dates of the underlying legal facts.
create function public.palma_document_evidence(p_workspace uuid,p_version uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=palma_private.actor();v public.document_versions%rowtype; r jsonb; ev jsonb; hashes jsonb;
begin
 select * into v from public.document_versions x where x.id=p_version and x.workspace_id=p_workspace;
 if u is null or not found or not palma_private.can_read_document_bytes(p_workspace,v.document_id)
 then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(jsonb_build_object('algorithm',d.algorithm,'digest',d.digest,'policy',d.policy_version,'at',d.recorded_at) order by d.algorithm),'[]'::jsonb)
 into hashes from public.document_version_digests d where d.version_id=v.id;
 -- Scan and extraction are service-side recorded results, not independent proof of correctness.
 with events as (
  select 'version.reserved'::text kind,v.created_at at_time,'server_record'::text assurance,null::text digest
  union all select 'version.finalized',v.finalized_at,'server_record',null where v.finalized_at is not null
  union all select case when v.state='ready' then 'scan.accepted' when v.state='rejected' then 'scan.rejected' else 'scan.finished' end,
   j.finished_at,'worker_result',null from palma_private.document_jobs j where j.version_id=v.id and j.kind='scan' and j.finished_at is not null
  union all select 'extraction.published',e.created_at,'worker_result',e.artifact_sha256 from palma_private.extractions e where e.version_id=v.id
  union all select 'original_export.authorized',a.created_at,'server_record',null from palma_private.audit_events a
  where a.workspace_id=p_workspace and a.object_id=v.id and a.actor=u and a.action='document.original_export.authorized'
 ), bounded as(select * from events order by at_time desc,kind limit 100)
 select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'at',at_time,'assurance',assurance,'artifact_sha256',digest) order by at_time desc,kind),'[]'::jsonb) into ev from bounded;
 return jsonb_build_object('schema','palma.evidence.timeline.v1','workspace',p_workspace,'version',v.id,
 'document',v.document_id,'version_no',v.version_no,'state',v.state,'digests',hashes,'events',ev,
 'limit',100,'coverage','recorded_version_lifecycle_and_own_export_authorizations');
end $$;
revoke all on function public.palma_document_evidence(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_document_evidence(uuid,uuid) to authenticated;
