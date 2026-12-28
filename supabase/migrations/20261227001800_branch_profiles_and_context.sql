-- Branch contact data is deliberately workspace-visible presentation data.
-- Immutable snapshots, separate from legal issuer identity and access grants.
create table palma_private.branch_profile_versions(
 workspace_id uuid not null references public.workspaces(id),branch_id uuid not null,
 language text not null check(language in ('he','en','ar')),
 revision integer not null check(revision between 1 and 1000000),contacts jsonb not null,
 actor uuid not null references auth.users(id),operation_id uuid not null,created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,branch_id,language,revision),unique(workspace_id,actor,operation_id)
);
alter table palma_private.branch_profile_versions enable row level security;
revoke all on table palma_private.branch_profile_versions from public,anon,authenticated,service_role;
create trigger immutable before update or delete on palma_private.branch_profile_versions for each row execute function palma_private.finance_immutable();
create function public.palma_branch_profile_read(p_workspace uuid,p_branch uuid,p_language text,p_revision integer default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v palma_private.branch_profile_versions%rowtype;
begin
 if not palma_private.letterhead_scope_access(p_workspace,'branch',p_branch,false) then raise exception 'Access denied' using errcode='42501';end if;
 if p_language is null or p_language not in ('he','en','ar') or p_revision is not null and p_revision not between 1 and 1000000 then raise exception 'Invalid profile selection' using errcode='22023';end if;
 select * into v from palma_private.branch_profile_versions where workspace_id=p_workspace and branch_id=p_branch and language=p_language and (p_revision is null or revision=p_revision) order by revision desc limit 1;
 if not found then return jsonb_build_object('status','missing','branch',p_branch,'language',p_language,'revision',0,'contacts','[]'::jsonb);end if;
 return jsonb_build_object('status','saved','branch',p_branch,'language',p_language,'revision',v.revision,'contacts',v.contacts);
end$$;

create function public.palma_branch_profile_save(p_workspace uuid,p_branch uuid,p_language text,p_expected integer,p_operation uuid,p_contacts jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();v palma_private.branch_profile_versions%rowtype;n integer;
begin
 if (not palma_private.letterhead_owner(p_workspace) or not palma_private.letterhead_scope_access(p_workspace,'branch',p_branch,false)) then raise exception 'Access denied' using errcode='42501';end if;
 if p_language is null or p_language not in ('he','en','ar') or p_expected is null or p_expected not between 0 and 999999 or p_operation is null then raise exception 'Invalid profile save' using errcode='22023';end if;
 perform palma_private.office_contacts_validate(p_contacts);
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role='owner' for share;
 if not found or (not palma_private.letterhead_owner(p_workspace) or not palma_private.letterhead_scope_access(p_workspace,'branch',p_branch,false)) then raise exception 'Access denied' using errcode='42501';end if;
 select * into v from palma_private.branch_profile_versions where workspace_id=p_workspace and actor=u and operation_id=p_operation;
 if found then
  if (v.branch_id,v.language,v.revision,v.contacts) is distinct from (p_branch,p_language,p_expected+1,p_contacts) then raise exception 'Operation mismatch' using errcode='22023';end if;
  return public.palma_branch_profile_read(p_workspace,p_branch,p_language,v.revision)||jsonb_build_object('replayed',true);
 end if;
 select coalesce(max(revision),0) into n from palma_private.branch_profile_versions where workspace_id=p_workspace and branch_id=p_branch and language=p_language;
 if n<>p_expected then return jsonb_build_object('status','conflict','revision',n);end if;
 insert into palma_private.branch_profile_versions(workspace_id,branch_id,language,revision,contacts,actor,operation_id) values(p_workspace,p_branch,p_language,n+1,p_contacts,u,p_operation);
 return public.palma_branch_profile_read(p_workspace,p_branch,p_language,n+1)||jsonb_build_object('replayed',false);
end$$;

create or replace function palma_private.letterhead_profile_validate(w uuid,l text,p jsonb) returns void language plpgsql stable set search_path='' as $$
declare z text;r jsonb;b jsonb;ref jsonb;clean jsonb:=p-'logos';rows jsonb;c jsonb;n integer;
begin
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>32000 then raise exception 'Invalid stationery' using errcode='22023';end if;
 foreach z in array array['header','footer'] loop
  b:=p->z;
  if jsonb_typeof(b->'rows') is distinct from 'array' then raise exception 'Invalid rows' using errcode='22023';end if;
  rows:='[]';
  for r in select value from jsonb_array_elements(b->'rows') loop
   if r ? 'profile' then
    ref:=r->'profile';
    if not palma_private.finance_exact(ref,case when ref ? 'branch' then array['id','revision','branch'] else array['id','revision'] end) or jsonb_typeof(ref->'id') is distinct from 'string' or jsonb_typeof(ref->'revision') is distinct from 'number' or ref->>'revision' !~ '^[0-9]{1,7}$' then raise exception 'Invalid profile reference' using errcode='22023';end if;
    n:=(ref->>'revision')::integer;
    if n not between 1 and 1000000 then raise exception 'Invalid profile revision' using errcode='22023';end if;
    if ref ? 'branch' then
     if jsonb_typeof(ref->'branch') is distinct from 'string' or ref->>'branch' !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12} v cross join lateral jsonb_array_elements(v.contacts) x where v.workspace_id=w and v.language=l and v.revision=n and x.value->>'id'=ref->>'id';
    end if;
    if not found or (c->>'field',c->>'text') is distinct from (r->>'field',r->>'text') then raise exception 'Profile reference mismatch' using errcode='22023';end if;
   end if;
   rows:=rows||jsonb_build_array(r-'profile');
  end loop;
  clean:=jsonb_set(clean,array[z,'rows'],rows);
 end loop;
 perform palma_private.letterhead_validate(clean);
end$$;
 then raise exception 'Invalid branch reference' using errcode='22023';end if;
     select x.value into c from palma_private.branch_profile_versions v cross join lateral jsonb_array_elements(v.contacts) x where v.workspace_id=w and v.branch_id=(ref->>'branch')::uuid and v.language=l and v.revision=n and x.value->>'id'=ref->>'id';
    else
     select x.value into c from palma_private.office_profile_versions v cross join lateral jsonb_array_elements(v.contacts) x where v.workspace_id=w and v.language=l and v.revision=n and x.value->>'id'=ref->>'id';
    if not found or (c->>'field',c->>'text') is distinct from (r->>'field',r->>'text') then raise exception 'Profile reference mismatch' using errcode='22023';end if;
   end if;
   rows:=rows||jsonb_build_array(r-'profile');
  end loop;
  clean:=jsonb_set(clean,array[z,'rows'],rows);
 end loop;
 perform palma_private.letterhead_validate(clean);
end$$;

-- Resolve two independently authorized presentation scopes. Entity wins over branch;
-- no assertion of a legal branch/entity relationship, and no issuer change.
create function public.palma_letterhead_context_select(p_workspace uuid,p_branch uuid,p_entity uuid,p_language text,p_family text,p_choice text,p_template uuid default null,p_revision integer default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb;t uuid;k text;i uuid;
begin
 if not palma_private.is_member(p_workspace) or (p_branch is not null and not palma_private.letterhead_scope_access(p_workspace,'branch',p_branch,false)) or (p_entity is not null and not palma_private.letterhead_scope_access(p_workspace,'entity',p_entity,false)) then raise exception 'Access denied' using errcode='42501';end if;
 r:=public.palma_letterhead_select(p_workspace,p_language,p_family,p_choice,p_template,p_revision);
 if p_choice<>'auto' then return r;end if;
 foreach k in array array['entity','branch'] loop
  i:=case when k='entity' then p_entity else p_branch end;
  if i is null then continue;end if;
  select q.template_id into t from (select distinct on(family) family,template_id,revision from palma_private.letterhead_scope_defaults where workspace_id=p_workspace and scope_kind=k and scope_id=i and language=p_language and family in (p_family,'general') order by family,revision desc) q where q.template_id is not null and not palma_private.letterhead_archived(p_workspace,q.template_id) order by (q.family=p_family) desc limit 1;
  if found then return public.palma_letterhead_named_read(p_workspace,t,null)||jsonb_build_object('selectionScope',k);end if;
 end loop;
 return r||jsonb_build_object('selectionScope','workspace');
end$$;
revoke all on function public.palma_branch_profile_read(uuid,uuid,text,integer),public.palma_branch_profile_save(uuid,uuid,text,integer,uuid,jsonb),public.palma_letterhead_context_select(uuid,uuid,uuid,text,text,text,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.palma_branch_profile_read(uuid,uuid,text,integer),public.palma_branch_profile_save(uuid,uuid,text,integer,uuid,jsonb),public.palma_letterhead_context_select(uuid,uuid,uuid,text,text,text,uuid,integer) to authenticated;
