-- Read models only: creator-scoped signing draft catalog and operation receipts.
-- No new mutation, preparation, signer invitation or signature execution.
create index sign_drafts_creator_source on palma_private.sign_drafts(creator,workspace_id,matter_id,source_version_id,id);
create function public.palma_sign_draft_list(p_workspace uuid,p_matter uuid,p_version uuid,p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $list$
declare u uuid:=palma_private.actor();result jsonb;
begin
 if u is null or not palma_private.sign_draft_access(p_workspace,p_matter,p_version) then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb) into result
 from (select d.id,d.source_version_id,d.document_sha256,v.revision,v.digest as draft_digest,v.created_at,false as signable
 from palma_private.sign_drafts d cross join lateral
 (select x.revision,x.digest,x.created_at from palma_private.sign_draft_versions x where x.draft_id=d.id order by x.revision desc limit 1) v
 where d.creator=u and d.workspace_id=p_workspace and d.matter_id=p_matter and d.source_version_id=p_version
 and (p_after is null or d.id>p_after) order by d.id limit 51) q;
 return jsonb_build_object('items',case when jsonb_array_length(result)>50 then result-50 else result end,
 'next',case when jsonb_array_length(result)>50 then result->49->>'id' else null end);
end $list$;

create function public.palma_sign_draft_receipts(p_workspace uuid,p_matter uuid,p_version uuid,p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $receipts$
declare u uuid:=palma_private.actor();result jsonb;
begin
 if u is null or not palma_private.sign_draft_access(p_workspace,p_matter,p_version) then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.operation_id),'[]'::jsonb) into result
 from (select v.operation_id,v.draft_id,v.revision,v.digest as draft_digest,v.created_at,false as signable
 from palma_private.sign_draft_versions v join palma_private.sign_drafts d on d.id=v.draft_id and d.workspace_id=v.workspace_id and d.matter_id=v.matter_id
 where d.creator=u and v.actor=u and d.workspace_id=p_workspace and d.matter_id=p_matter and d.source_version_id=p_version
 and (p_after is null or v.operation_id>p_after) order by v.operation_id limit 51) q;
 return jsonb_build_object('items',case when jsonb_array_length(result)>50 then result-50 else result end,
 'next',case when jsonb_array_length(result)>50 then result->49->>'operation_id' else null end);
end $receipts$;
revoke all on function public.palma_sign_draft_list(uuid,uuid,uuid,uuid),public.palma_sign_draft_receipts(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_sign_draft_list(uuid,uuid,uuid,uuid),public.palma_sign_draft_receipts(uuid,uuid,uuid,uuid) to authenticated;
