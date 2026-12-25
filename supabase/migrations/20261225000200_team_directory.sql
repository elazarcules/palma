-- Read-only team directory. No membership or matter grant mutations.
-- An administrative role does not imply access to any legal matter.
create function public.palma_team_page(p_workspace uuid,p_after uuid default null)
returns table(user_id uuid,email text,role text,active boolean)
language plpgsql stable security definer set search_path='' as $$
declare a uuid:=palma_private.actor();
begin
 if a is null or not exists(select 1 from public.memberships m join public.workspaces w on w.id=m.workspace_id
 where m.workspace_id=p_workspace and m.user_id=a and m.active and m.role in ('owner','admin') and w.kind in ('firm','project')) then
  raise exception 'Access denied' using errcode='42501';
 end if;
 return query select m.user_id,case when u.email_confirmed_at is not null then u.email::text else null end,m.role,m.active
 from public.memberships m join auth.users u on u.id=m.user_id
 where m.workspace_id=p_workspace and (p_after is null or m.user_id>p_after)
 order by m.user_id limit 51;
end $$;

create function public.palma_matter_people_page(p_workspace uuid,p_matter uuid,p_after uuid default null)
returns table(user_id uuid,email text,role text,can_share boolean)
language plpgsql stable security definer set search_path='' as $$
begin
 if not palma_private.is_participant(p_workspace,p_matter) then
  raise exception 'Access denied' using errcode='42501';
 end if;
 return query select p.user_id,case when u.email_confirmed_at is not null then u.email::text else null end,m.role,p.can_share
 from public.matter_participants p join public.memberships m on m.workspace_id=p.workspace_id and m.user_id=p.user_id
 join auth.users u on u.id=p.user_id
 where p.workspace_id=p_workspace and p.matter_id=p_matter and m.active
 and (p_after is null or p.user_id>p_after)
 and not exists(select 1 from palma_private.matter_denials d where d.workspace_id=p.workspace_id and d.matter_id=p.matter_id and d.user_id=p.user_id)
 order by p.user_id limit 51;
end $$;

revoke all on function public.palma_team_page(uuid,uuid),public.palma_matter_people_page(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_team_page(uuid,uuid),public.palma_matter_people_page(uuid,uuid,uuid) to authenticated;
