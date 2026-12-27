-- Local connected reference: exact immutable version reads and scoped receipts.
create function public.palma_finance_term_version(p_workspace uuid,p_entity uuid,p_object uuid,p_version integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$declare result jsonb;begin
 if not palma_private.finance_terms_access(p_workspace,p_entity,false) then raise exception 'Access denied' using errcode='42501';end if;
 select jsonb_build_object('id',o.id,'kind',o.kind,'version',v.version,'title',v.title,'effective_from',v.effective_from,'effective_until',v.effective_until,'terms',v.terms,'state',v.state)
 into result from palma_private.finance_term_objects o join palma_private.finance_term_versions v on v.entity_id=o.entity_id and v.object_id=o.id
 where o.entity_id=p_entity and o.id=p_object and v.version=p_version;
 if not found then raise exception 'Version unavailable' using errcode='42501';end if;
 return result;
end$$;
create function public.palma_party_capabilities(p_workspace uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 return jsonb_build_object('can_create',exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=palma_private.actor() and active and role in ('owner','admin','lawyer')));
end$$;
-- Only the caller's completed operation metadata, still-readable party AND
-- matter, never the original request (names/titles or other command fields).
create function public.palma_party_receipts(p_workspace uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$declare result jsonb;begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc,q.operation_id),'[]'::jsonb) into result from
 (select operation_id,created_at,response from palma_private.party_operations
 where workspace_id=p_workspace and actor=palma_private.actor()
 and palma_private.party_can_read(p_workspace,(response->>'party')::uuid)
 and ((response->>'matter') is null or palma_private.is_participant(p_workspace,(response->>'matter')::uuid))
 order by created_at desc,operation_id limit 50) q;
 return result;
end$$;
-- Existing operation timestamps are unknown; new writes receive a timestamp.
alter table palma_private.finance_term_operations add column created_at timestamptz;
alter table palma_private.finance_term_operations alter column created_at set default clock_timestamp();
create function public.palma_finance_term_receipts(p_workspace uuid,p_entity uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$declare result jsonb;begin
 if not palma_private.finance_terms_access(p_workspace,p_entity,false) then raise exception 'Access denied' using errcode='42501';end if;
 -- Earlier operations have no timestamp: do not fabricate chronology.
 select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc nulls last,q.operation_id),'[]'::jsonb) into result from
 (select operation_id,response,created_at from palma_private.finance_term_operations
 where actor=palma_private.actor() and entity_id=p_entity order by created_at desc nulls last,operation_id limit 50) q;
 return result;
end$$;
revoke all on function public.palma_finance_term_version(uuid,uuid,uuid,integer),public.palma_party_capabilities(uuid),public.palma_party_receipts(uuid),public.palma_finance_term_receipts(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_finance_term_version(uuid,uuid,uuid,integer),public.palma_party_capabilities(uuid),public.palma_party_receipts(uuid),public.palma_finance_term_receipts(uuid,uuid) to authenticated;
