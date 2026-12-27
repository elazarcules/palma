-- Local contextual capability projection; not authorization for subsequent writes.
create function public.palma_matter_party_capabilities(p_workspace uuid,p_matter uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$begin
 if not palma_private.is_participant(p_workspace,p_matter) then raise exception 'Access denied' using errcode='42501';end if;
 return jsonb_build_object('can_link',palma_private.party_matter_can_link(p_workspace,p_matter) and exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=palma_private.actor() and active and role in ('owner','admin','lawyer')));
end$$;
revoke all on function public.palma_matter_party_capabilities(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_matter_party_capabilities(uuid,uuid) to authenticated;
