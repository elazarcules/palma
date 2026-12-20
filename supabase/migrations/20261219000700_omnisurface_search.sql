-- Literal, bounded metadata search. Invoker RLS is the authority.
-- No global search, extracted text, guest search or semantic index.
create function public.palma_search_workspace(p_workspace uuid,p_query text)
returns table(id uuid,kind text,label text)
language sql stable security invoker set search_path='' as $$
 with q as (
 select lower(btrim(p_query)) as needle
 where p_workspace is not null and char_length(btrim(p_query)) between 2 and 120
 and palma_private.is_member(p_workspace)
 ), hits as (
 select m.id,'matter'::text as kind,m.title as label
 from public.matters m cross join q
 where m.workspace_id=p_workspace and strpos(lower(m.title),q.needle)>0
 union all
 select r.id,r.kind,r.title
 from public.resources r cross join q
 where r.workspace_id=p_workspace and palma_private.is_participant(r.workspace_id,r.matter_id)
 and strpos(lower(r.title),q.needle)>0
 )
 select h.id,h.kind,h.label from hits h
 order by lower(h.label),h.kind,h.id limit 20
$$;
revoke all on function public.palma_search_workspace(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.palma_search_workspace(uuid,text) to authenticated;

-- Workspace-scoped comparison wrapper; existing RPC still checks both sources.
create function public.palma_request_comparison_in_workspace(p_workspace uuid,p_old uuid,p_new uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.document_versions where id=p_old and workspace_id=p_workspace)
 or not exists(select 1 from public.document_versions where id=p_new and workspace_id=p_workspace)
 then raise exception 'Access denied' using errcode='42501'; end if;
 return public.palma_request_comparison(p_old,p_new);
end $$;
revoke all on function public.palma_request_comparison_in_workspace(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_request_comparison_in_workspace(uuid,uuid,uuid) to authenticated;
