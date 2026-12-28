-- Office branches are presentation units, not legal issuers or ACLs.
-- Scoped defaults select workspace-public stationery only; no implicit finance grant.
create table palma_private.office_branch_versions(
 workspace_id uuid not null references public.workspaces(id),branch_id uuid not null,
 revision integer not null check(revision between 1 and 1000000),labels jsonb not null,
 actor uuid not null references auth.users(id),operation_id uuid not null,created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,branch_id,revision),unique(workspace_id,actor,operation_id)
);
create table palma_private.letterhead_scope_defaults(
 workspace_id uuid not null references public.workspaces(id),scope_kind text not null check(scope_kind in ('branch','entity')),scope_id uuid not null,
 language text not null check(language in ('he','en','ar')),family text not null check(family in ('general','contract','litigation','accounting','report','letter','custom')),
 revision integer not null check(revision between 1 and 1000000),template_id uuid,
 actor uuid not null references auth.users(id),operation_id uuid not null,created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,scope_kind,scope_id,language,family,revision),unique(workspace_id,actor,operation_id)
);
alter table palma_private.office_branch_versions enable row level security;
alter table palma_private.letterhead_scope_defaults enable row level security;
revoke all on table palma_private.office_branch_versions,palma_private.letterhead_scope_defaults from public,anon,authenticated,service_role;
create trigger immutable before update or delete on palma_private.office_branch_versions for each row execute function palma_private.finance_immutable();
create trigger immutable before update or delete on palma_private.letterhead_scope_defaults for each row execute function palma_private.finance_immutable();
create function public.palma_office_branches(p_workspace uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',q.branch_id,'revision',q.revision,'labels',q.labels) order by q.labels->>'he',q.branch_id) from (select distinct on(branch_id) branch_id,revision,labels from palma_private.office_branch_versions where workspace_id=p_workspace order by branch_id,revision desc) q),'[]');
end$$;
create function public.palma_office_branch_save(p_workspace uuid,p_branch uuid,p_expected integer,p_operation uuid,p_labels jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();v palma_private.office_branch_versions%rowtype;n integer;k text;
begin
 if not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_branch is null or p_operation is null or p_expected is null or p_expected not between 0 and 999999 or not palma_private.finance_exact(p_labels,array['he','en','ar']) then raise exception 'Invalid branch' using errcode='22023';end if;
 foreach k in array array['he','en','ar'] loop
  if jsonb_typeof(p_labels->k) is distinct from 'string' or length(btrim(p_labels->>k)) not between 1 and 100 or p_labels->>k ~ '[[:cntrl:]]' then raise exception 'Invalid branch label' using errcode='22023';end if;
 end loop;
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role='owner' for share;
 if not found or not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select * into v from palma_private.office_branch_versions where workspace_id=p_workspace and actor=u and operation_id=p_operation;
 if found then
  if (v.branch_id,v.revision,v.labels) is distinct from (p_branch,p_expected+1,p_labels) then raise exception 'Operation mismatch' using errcode='22023';end if;
  return jsonb_build_object('status','saved','id',v.branch_id,'revision',v.revision,'replayed',true);
 end if;
 select coalesce(max(revision),0) into n from palma_private.office_branch_versions where workspace_id=p_workspace and branch_id=p_branch;
 if n<>p_expected then return jsonb_build_object('status','conflict','revision',n);end if;
 if n=0 and (select count(distinct branch_id) from palma_private.office_branch_versions where workspace_id=p_workspace)>=30 then raise exception 'Branch limit' using errcode='22023';end if;
 insert into palma_private.office_branch_versions(workspace_id,branch_id,revision,labels,actor,operation_id) values(p_workspace,p_branch,n+1,p_labels,u,p_operation);
 return jsonb_build_object('status','saved','id',p_branch,'revision',n+1,'replayed',false);
end$$;
create function palma_private.letterhead_scope_access(w uuid,k text,i uuid,editing boolean) returns boolean language sql stable security definer set search_path='' as $$
 select palma_private.is_member(w) and case when k='branch' then exists(select 1 from palma_private.office_branch_versions where workspace_id=w and branch_id=i)
 when k='entity' then palma_private.finance_terms_access(w,i,editing) else false end
$$;
create function public.palma_letterhead_scope_defaults(p_workspace uuid,p_kind text,p_scope uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not palma_private.letterhead_scope_access(p_workspace,p_kind,p_scope,false) then raise exception 'Access denied' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('language',q.language,'family',q.family,'template',q.template_id,'revision',q.revision) order by q.language,q.family) from (select distinct on(language,family) language,family,template_id,revision from palma_private.letterhead_scope_defaults where workspace_id=p_workspace and scope_kind=p_kind and scope_id=p_scope order by language,family,revision desc) q),'[]');
end$$;
create function public.palma_letterhead_scope_default(p_workspace uuid,p_kind text,p_scope uuid,p_language text,p_family text,p_template uuid,p_expected integer,p_operation uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();v palma_private.letterhead_scope_defaults%rowtype;n integer;
begin
 if not palma_private.letterhead_owner(p_workspace) or not palma_private.letterhead_scope_access(p_workspace,p_kind,p_scope,true) then raise exception 'Access denied' using errcode='42501';end if;
 if p_operation is null or p_expected is null or p_expected not between 0 and 999999 or p_language is null or p_language not in ('he','en','ar') or p_family is null or p_family not in ('general','contract','litigation','accounting','report','letter','custom') then raise exception 'Invalid default' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role='owner' for share;
 if not found then raise exception 'Access denied' using errcode='42501';end if;
 if p_kind='entity' then
  perform 1 from palma_private.finance_entities x join palma_private.finance_terms_grants g on g.workspace_id=x.workspace_id and g.entity_id=x.id where x.workspace_id=p_workspace and x.id=p_scope and x.active and g.actor=u and g.active and g.permission='edit' for share of x,g;
  if not found then raise exception 'Access denied' using errcode='42501';end if;
 end if;
 if not palma_private.letterhead_owner(p_workspace) or not palma_private.letterhead_scope_access(p_workspace,p_kind,p_scope,true) then raise exception 'Access denied' using errcode='42501';end if;
 select * into v from palma_private.letterhead_scope_defaults where workspace_id=p_workspace and actor=u and operation_id=p_operation;
 if found then
  if (v.scope_kind,v.scope_id,v.language,v.family,v.template_id,v.revision) is distinct from (p_kind,p_scope,p_language,p_family,p_template,p_expected+1) then raise exception 'Operation mismatch' using errcode='22023';end if;
  return jsonb_build_object('status','saved','revision',v.revision,'replayed',true);
 end if;
 if p_template is not null and (palma_private.letterhead_archived(p_workspace,p_template) or not exists(select 1 from palma_private.letterhead_named_versions where workspace_id=p_workspace and template_id=p_template and language=p_language and family in (p_family,'general'))) then raise exception 'Template unavailable' using errcode='42501';end if;
 select coalesce(max(revision),0) into n from palma_private.letterhead_scope_defaults where workspace_id=p_workspace and scope_kind=p_kind and scope_id=p_scope and language=p_language and family=p_family;
 if n<>p_expected then return jsonb_build_object('status','conflict','revision',n);end if;
 insert into palma_private.letterhead_scope_defaults(workspace_id,scope_kind,scope_id,language,family,revision,template_id,actor,operation_id) values(p_workspace,p_kind,p_scope,p_language,p_family,n+1,p_template,u,p_operation);
 return jsonb_build_object('status','saved','revision',n+1,'replayed',false);
end$$;
create function public.palma_letterhead_scoped_select(p_workspace uuid,p_kind text,p_scope uuid,p_language text,p_family text,p_choice text,p_template uuid default null,p_revision integer default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb;t uuid;
begin
 if not palma_private.letterhead_scope_access(p_workspace,p_kind,p_scope,false) then raise exception 'Access denied' using errcode='42501';end if;
 -- Validate the entire selection using existing same-language resolver.
 r:=public.palma_letterhead_select(p_workspace,p_language,p_family,p_choice,p_template,p_revision);
 if p_choice<>'auto' then return r;end if;
 select q.template_id into t from (select distinct on(family) family,template_id,revision from palma_private.letterhead_scope_defaults where workspace_id=p_workspace and scope_kind=p_kind and scope_id=p_scope and language=p_language and family in (p_family,'general') order by family,revision desc) q where q.template_id is not null and not palma_private.letterhead_archived(p_workspace,q.template_id) order by (q.family=p_family) desc limit 1;
 if found then return public.palma_letterhead_named_read(p_workspace,t,null)||jsonb_build_object('selectionScope',p_kind);end if;
 return r||jsonb_build_object('selectionScope','workspace');
end$$;
create or replace function public.palma_letterhead_lifecycle(p_workspace uuid,p_template uuid,p_expected integer,p_operation uuid,p_archived boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();v palma_private.letterhead_lifecycle%rowtype;n integer;
begin
 if not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_template is null or p_expected is null or p_expected not between 0 and 999999 or p_operation is null or p_archived is null then raise exception 'Invalid lifecycle action' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role='owner' for share;
 if not found or not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if not exists(select 1 from palma_private.letterhead_named_versions where workspace_id=p_workspace and template_id=p_template) then raise exception 'Template unavailable' using errcode='42501';end if;
 select * into v from palma_private.letterhead_lifecycle where workspace_id=p_workspace and actor=u and operation_id=p_operation;
 if found then
  if (v.template_id,v.revision,v.archived) is distinct from (p_template,p_expected+1,p_archived) then raise exception 'Operation mismatch' using errcode='22023';end if;
  return jsonb_build_object('status','saved','revision',v.revision,'archived',v.archived,'replayed',true);
 end if;
 select coalesce(max(revision),0) into n from palma_private.letterhead_lifecycle where workspace_id=p_workspace and template_id=p_template;
 if n<>p_expected then return jsonb_build_object('status','conflict','revision',n);end if;
 if palma_private.letterhead_archived(p_workspace,p_template)=p_archived then raise exception 'State already selected' using errcode='22023';end if;
 if p_archived and (exists(select 1 from (select distinct on(language,family) template_id from palma_private.letterhead_family_defaults where workspace_id=p_workspace order by language,family,revision desc) q where q.template_id=p_template) or exists(select 1 from (select distinct on(scope_kind,scope_id,language,family) template_id from palma_private.letterhead_scope_defaults where workspace_id=p_workspace order by scope_kind,scope_id,language,family,revision desc) q where q.template_id=p_template)) then raise exception 'Clear or replace active defaults first' using errcode='22023';end if;
 insert into palma_private.letterhead_lifecycle(workspace_id,template_id,revision,archived,actor,operation_id) values(p_workspace,p_template,n+1,p_archived,u,p_operation);
 return jsonb_build_object('status','saved','revision',n+1,'archived',p_archived,'replayed',false);
end$$;

revoke all on function palma_private.letterhead_scope_access(uuid,text,uuid,boolean),public.palma_office_branches(uuid),public.palma_office_branch_save(uuid,uuid,integer,uuid,jsonb),public.palma_letterhead_scope_defaults(uuid,text,uuid),public.palma_letterhead_scope_default(uuid,text,uuid,text,text,uuid,integer,uuid),public.palma_letterhead_scoped_select(uuid,text,uuid,text,text,text,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.palma_office_branches(uuid),public.palma_office_branch_save(uuid,uuid,integer,uuid,jsonb),public.palma_letterhead_scope_defaults(uuid,text,uuid),public.palma_letterhead_scope_default(uuid,text,uuid,text,text,uuid,integer,uuid),public.palma_letterhead_scoped_select(uuid,text,uuid,text,text,text,uuid,integer) to authenticated;
