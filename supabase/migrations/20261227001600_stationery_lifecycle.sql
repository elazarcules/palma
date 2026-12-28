-- Append-only archive/restore events. Historical exact reads remain available.
-- Clearing a family default is a new null-valued revision, never a delete.
alter table palma_private.letterhead_family_defaults alter column template_id drop not null;
create table palma_private.letterhead_lifecycle(
 workspace_id uuid not null references public.workspaces(id),template_id uuid not null,
 revision integer not null check(revision between 1 and 1000000),archived boolean not null,
 actor uuid not null references auth.users(id),operation_id uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,template_id,revision),unique(workspace_id,actor,operation_id)
);
alter table palma_private.letterhead_lifecycle enable row level security;
revoke all on table palma_private.letterhead_lifecycle from public,anon,authenticated,service_role;
create trigger immutable before update or delete on palma_private.letterhead_lifecycle for each row execute function palma_private.finance_immutable();
create function palma_private.letterhead_archived(w uuid,t uuid) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select archived from palma_private.letterhead_lifecycle where workspace_id=w and template_id=t order by revision desc limit 1),false)
$$;
create function public.palma_letterhead_lifecycle(p_workspace uuid,p_template uuid,p_expected integer,p_operation uuid,p_archived boolean) returns jsonb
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
 if p_archived and exists(select 1 from (select distinct on(language,family) template_id from palma_private.letterhead_family_defaults where workspace_id=p_workspace order by language,family,revision desc) q where q.template_id=p_template) then raise exception 'Clear or replace active defaults first' using errcode='22023';end if;
 insert into palma_private.letterhead_lifecycle(workspace_id,template_id,revision,archived,actor,operation_id) values(p_workspace,p_template,n+1,p_archived,u,p_operation);
 return jsonb_build_object('status','saved','revision',n+1,'archived',p_archived,'replayed',false);
end$$;
create or replace function public.palma_letterhead_library(p_workspace uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 return jsonb_build_object('canManage',palma_private.letterhead_owner(p_workspace),
 'templates',coalesce((select jsonb_agg(jsonb_build_object('id',q.template_id,'language',q.language,'family',q.family,'revision',q.revision,'title',q.layout->>'title','archived',palma_private.letterhead_archived(p_workspace,q.template_id),'lifecycleRevision',coalesce((select max(revision) from palma_private.letterhead_lifecycle where workspace_id=p_workspace and template_id=q.template_id),0)) order by q.language,q.family,q.layout->>'title',q.template_id) from
 (select distinct on(template_id) template_id,language,family,revision,layout from palma_private.letterhead_named_versions where workspace_id=p_workspace order by template_id,revision desc) q),'[]'),
 'defaults',coalesce((select jsonb_agg(jsonb_build_object('language',q.language,'family',q.family,'template',q.template_id,'revision',q.revision) order by q.language,q.family) from
 (select distinct on(language,family) language,family,template_id,revision from palma_private.letterhead_family_defaults where workspace_id=p_workspace order by language,family,revision desc) q),'[]'));
end$$;

create or replace function public.palma_letterhead_named_save(p_workspace uuid,p_template uuid,p_language text,p_family text,p_expected integer,p_operation uuid,p_layout jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();v palma_private.letterhead_named_versions%rowtype;n integer;
begin
 if not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_template is null or p_operation is null or p_language is null or p_language not in ('he','en','ar') or p_family is null or p_family not in ('general','contract','litigation','accounting','report','letter','custom') or p_expected is null or p_expected not between 0 and 999999 then raise exception 'Invalid save' using errcode='22023';end if;
 perform palma_private.letterhead_profile_validate(p_workspace,p_language,p_layout);perform palma_private.letterhead_logos_validate(p_workspace,p_layout);
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role='owner' for share;
 if not found or not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select * into v from palma_private.letterhead_named_versions where workspace_id=p_workspace and actor=u and operation_id=p_operation;
 if found then
  if (v.template_id,v.language,v.family,v.revision,v.layout) is distinct from (p_template,p_language,p_family,p_expected+1,p_layout) then raise exception 'Operation mismatch' using errcode='22023';end if;
  return public.palma_letterhead_named_read(p_workspace,p_template,v.revision)||jsonb_build_object('replayed',true);
 end if;
 select * into v from palma_private.letterhead_named_versions where workspace_id=p_workspace and template_id=p_template order by revision desc limit 1;
 n:=coalesce(v.revision,0);
 if palma_private.letterhead_archived(p_workspace,p_template) then raise exception 'Archived template' using errcode='42501';end if;
 if n<>p_expected then return jsonb_build_object('status','conflict','revision',n);end if;
 if n>0 and (v.language,v.family) is distinct from (p_language,p_family) then raise exception 'Clone to change language or family' using errcode='22023';end if;
 if n=0 and (select count(distinct template_id) from palma_private.letterhead_named_versions where workspace_id=p_workspace)>=60 then raise exception 'Template quota reached' using errcode='22023';end if;
 insert into palma_private.letterhead_named_versions(workspace_id,template_id,language,family,revision,layout,actor,operation_id) values(p_workspace,p_template,p_language,p_family,n+1,p_layout,u,p_operation);
 return public.palma_letterhead_named_read(p_workspace,p_template,n+1)||jsonb_build_object('replayed',false);
end$$;


create or replace function public.palma_letterhead_family_default(p_workspace uuid,p_template uuid,p_language text,p_family text,p_expected integer,p_operation uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();v palma_private.letterhead_family_defaults%rowtype;n integer;
begin
 if not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_operation is null or p_expected is null or p_expected not between 0 and 999999 or p_language is null or p_language not in ('he','en','ar') or p_family is null or p_family not in ('general','contract','litigation','accounting','report','letter','custom') then raise exception 'Invalid default' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role='owner' for share;
 if not found or not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select * into v from palma_private.letterhead_family_defaults where workspace_id=p_workspace and actor=u and operation_id=p_operation;
 if found then
  if (v.template_id,v.language,v.family,v.revision) is distinct from (p_template,p_language,p_family,p_expected+1) then raise exception 'Operation mismatch' using errcode='22023';end if;
  return jsonb_build_object('status','saved','revision',v.revision,'replayed',true);
 end if;
 if p_template is not null and (palma_private.letterhead_archived(p_workspace,p_template) or not exists(select 1 from palma_private.letterhead_named_versions where workspace_id=p_workspace and template_id=p_template and language=p_language and family in (p_family,'general'))) then raise exception 'Template unavailable' using errcode='42501';end if;
 select coalesce(max(revision),0) into n from palma_private.letterhead_family_defaults where workspace_id=p_workspace and language=p_language and family=p_family;
 if n<>p_expected then return jsonb_build_object('status','conflict','revision',n);end if;
 insert into palma_private.letterhead_family_defaults(workspace_id,language,family,revision,template_id,actor,operation_id) values(p_workspace,p_language,p_family,n+1,p_template,u,p_operation);
 return jsonb_build_object('status','saved','revision',n+1,'replayed',false);
end$$;

create or replace function public.palma_letterhead_select(p_workspace uuid,p_language text,p_family text,p_choice text,p_template uuid default null,p_revision integer default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb;t uuid;
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_language is null or p_language not in ('he','en','ar') or p_family is null or p_family not in ('general','contract','litigation','accounting','report','letter','custom') or p_choice is null or p_choice not in ('auto','named','legacy','none') or p_revision is not null and p_revision not between 1 and 1000000 or (p_choice='named') is distinct from (p_template is not null) or p_choice in ('auto','none') and p_revision is not null then raise exception 'Invalid selection' using errcode='22023';end if;
 if p_choice='none' then return jsonb_build_object('status','none','language',p_language,'family',p_family);end if;
 if p_choice='named' then
  if palma_private.letterhead_archived(p_workspace,p_template) then return jsonb_build_object('status','missing','language',p_language,'family',p_family);end if;
  r:=public.palma_letterhead_named_read(p_workspace,p_template,p_revision);
  if r->>'status'='saved' and r->>'language'=p_language then return r;end if;
  return jsonb_build_object('status','missing','language',p_language,'family',p_family);
 end if;
 if p_choice='auto' then
  select q.template_id into t from (select distinct on(family) family,template_id,revision from palma_private.letterhead_family_defaults where workspace_id=p_workspace and language=p_language and family in (p_family,'general') order by family,revision desc) q where q.template_id is not null and not palma_private.letterhead_archived(p_workspace,q.template_id) order by (q.family=p_family) desc limit 1;
  if found then return public.palma_letterhead_named_read(p_workspace,t,null);end if;
 end if;
 r:=public.palma_letterhead_resolve(p_workspace,p_language,p_revision);
 return r||jsonb_build_object('kind','legacy','family','general');
end$$;

revoke all on function palma_private.letterhead_archived(uuid,uuid),public.palma_letterhead_lifecycle(uuid,uuid,integer,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.palma_letterhead_lifecycle(uuid,uuid,integer,uuid,boolean) to authenticated;
