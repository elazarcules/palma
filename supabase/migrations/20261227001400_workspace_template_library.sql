-- Named stationery templates supplement legacy per-language general layouts.
-- Stable template IDs, immutable revisions, explicit same-language family defaults.
create table palma_private.letterhead_named_versions(
 workspace_id uuid not null references public.workspaces(id),template_id uuid not null,
 language text not null check(language in ('he','en','ar')),
 family text not null check(family in ('general','contract','litigation','accounting','report','letter','custom')),
 revision integer not null check(revision between 1 and 1000000),layout jsonb not null,
 actor uuid not null references auth.users(id),operation_id uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,template_id,revision),unique(workspace_id,actor,operation_id)
);
create table palma_private.letterhead_family_defaults(
 workspace_id uuid not null references public.workspaces(id),
 language text not null check(language in ('he','en','ar')),
 family text not null check(family in ('general','contract','litigation','accounting','report','letter','custom')),
 revision integer not null check(revision between 1 and 1000000),
 template_id uuid not null,actor uuid not null references auth.users(id),operation_id uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,language,family,revision),unique(workspace_id,actor,operation_id)
);
alter table palma_private.letterhead_named_versions enable row level security;
alter table palma_private.letterhead_family_defaults enable row level security;
revoke all on table palma_private.letterhead_named_versions,palma_private.letterhead_family_defaults from public,anon,authenticated,service_role;
create trigger immutable before update or delete on palma_private.letterhead_named_versions for each row execute function palma_private.finance_immutable();
create trigger immutable before update or delete on palma_private.letterhead_family_defaults for each row execute function palma_private.finance_immutable();
create function public.palma_letterhead_library(p_workspace uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 return jsonb_build_object('canManage',palma_private.letterhead_owner(p_workspace),
 'templates',coalesce((select jsonb_agg(jsonb_build_object('id',q.template_id,'language',q.language,'family',q.family,'revision',q.revision,'title',q.layout->>'title') order by q.language,q.family,q.layout->>'title',q.template_id) from
 (select distinct on(template_id) template_id,language,family,revision,layout from palma_private.letterhead_named_versions where workspace_id=p_workspace order by template_id,revision desc) q),'[]'),
 'defaults',coalesce((select jsonb_agg(jsonb_build_object('language',q.language,'family',q.family,'template',q.template_id,'revision',q.revision) order by q.language,q.family) from
 (select distinct on(language,family) language,family,template_id,revision from palma_private.letterhead_family_defaults where workspace_id=p_workspace order by language,family,revision desc) q),'[]'));
end$$;
create function public.palma_letterhead_named_read(p_workspace uuid,p_template uuid,p_revision integer default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v palma_private.letterhead_named_versions%rowtype;
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_template is null or p_revision is not null and p_revision not between 1 and 1000000 then raise exception 'Invalid selection' using errcode='22023';end if;
 select * into v from palma_private.letterhead_named_versions where workspace_id=p_workspace and template_id=p_template and (p_revision is null or revision=p_revision) order by revision desc limit 1;
 if not found then return jsonb_build_object('status','missing');end if;
 return jsonb_build_object('status','saved','kind','named','template',v.template_id,'language',v.language,'family',v.family,'revision',v.revision,'layout',v.layout,'digest',encode(sha256(convert_to(v.layout::text,'UTF8')),'hex'));
end$$;
create function public.palma_letterhead_named_save(p_workspace uuid,p_template uuid,p_language text,p_family text,p_expected integer,p_operation uuid,p_layout jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();v palma_private.letterhead_named_versions%rowtype;n integer;
begin
 if not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_template is null or p_operation is null or p_language is null or p_language not in ('he','en','ar') or p_family is null or p_family not in ('general','contract','litigation','accounting','report','letter','custom') or p_expected is null or p_expected not between 0 and 999999 then raise exception 'Invalid save' using errcode='22023';end if;
 perform palma_private.letterhead_validate(p_layout-'logos');perform palma_private.letterhead_logos_validate(p_workspace,p_layout);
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
 if n<>p_expected then return jsonb_build_object('status','conflict','revision',n);end if;
 if n>0 and (v.language,v.family) is distinct from (p_language,p_family) then raise exception 'Clone to change language or family' using errcode='22023';end if;
 if n=0 and (select count(distinct template_id) from palma_private.letterhead_named_versions where workspace_id=p_workspace)>=60 then raise exception 'Template quota reached' using errcode='22023';end if;
 insert into palma_private.letterhead_named_versions(workspace_id,template_id,language,family,revision,layout,actor,operation_id) values(p_workspace,p_template,p_language,p_family,n+1,p_layout,u,p_operation);
 return public.palma_letterhead_named_read(p_workspace,p_template,n+1)||jsonb_build_object('replayed',false);
end$$;
create function public.palma_letterhead_family_default(p_workspace uuid,p_template uuid,p_language text,p_family text,p_expected integer,p_operation uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();v palma_private.letterhead_family_defaults%rowtype;n integer;
begin
 if not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_template is null or p_operation is null or p_expected is null or p_expected not between 0 and 999999 or p_language is null or p_language not in ('he','en','ar') or p_family is null or p_family not in ('general','contract','litigation','accounting','report','letter','custom') then raise exception 'Invalid default' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role='owner' for share;
 if not found or not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select * into v from palma_private.letterhead_family_defaults where workspace_id=p_workspace and actor=u and operation_id=p_operation;
 if found then
  if (v.template_id,v.language,v.family,v.revision) is distinct from (p_template,p_language,p_family,p_expected+1) then raise exception 'Operation mismatch' using errcode='22023';end if;
  return jsonb_build_object('status','saved','revision',v.revision,'replayed',true);
 end if;
 if not exists(select 1 from palma_private.letterhead_named_versions where workspace_id=p_workspace and template_id=p_template and language=p_language and family in (p_family,'general')) then raise exception 'Template unavailable' using errcode='42501';end if;
 select coalesce(max(revision),0) into n from palma_private.letterhead_family_defaults where workspace_id=p_workspace and language=p_language and family=p_family;
 if n<>p_expected then return jsonb_build_object('status','conflict','revision',n);end if;
 insert into palma_private.letterhead_family_defaults(workspace_id,language,family,revision,template_id,actor,operation_id) values(p_workspace,p_language,p_family,n+1,p_template,u,p_operation);
 return jsonb_build_object('status','saved','revision',n+1,'replayed',false);
end$$;
-- Explicit selection never falls back. Automatic choice is strictly same language.
-- This produces a selection candidate, not an issued or signed document.
create function public.palma_letterhead_select(p_workspace uuid,p_language text,p_family text,p_choice text,p_template uuid default null,p_revision integer default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb;t uuid;
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_language is null or p_language not in ('he','en','ar') or p_family is null or p_family not in ('general','contract','litigation','accounting','report','letter','custom') or p_choice is null or p_choice not in ('auto','named','legacy','none') or p_revision is not null and p_revision not between 1 and 1000000 or (p_choice='named') is distinct from (p_template is not null) or p_choice in ('auto','none') and p_revision is not null then raise exception 'Invalid selection' using errcode='22023';end if;
 if p_choice='none' then return jsonb_build_object('status','none','language',p_language,'family',p_family);end if;
 if p_choice='named' then
  r:=public.palma_letterhead_named_read(p_workspace,p_template,p_revision);
  if r->>'status'='saved' and r->>'language'=p_language then return r;end if;
  return jsonb_build_object('status','missing','language',p_language,'family',p_family);
 end if;
 if p_choice='auto' then
  select template_id into t from palma_private.letterhead_family_defaults where workspace_id=p_workspace and language=p_language and family in (p_family,'general') order by (family=p_family) desc,revision desc limit 1;
  if found then return public.palma_letterhead_named_read(p_workspace,t,null);end if;
 end if;
 r:=public.palma_letterhead_resolve(p_workspace,p_language,p_revision);
 return r||jsonb_build_object('kind','legacy','family','general');
end$$;
revoke all on function public.palma_letterhead_library(uuid),public.palma_letterhead_named_read(uuid,uuid,integer),public.palma_letterhead_named_save(uuid,uuid,text,text,integer,uuid,jsonb),public.palma_letterhead_family_default(uuid,uuid,text,text,integer,uuid),public.palma_letterhead_select(uuid,text,text,text,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.palma_letterhead_library(uuid),public.palma_letterhead_named_read(uuid,uuid,integer),public.palma_letterhead_named_save(uuid,uuid,text,text,integer,uuid,jsonb),public.palma_letterhead_family_default(uuid,uuid,text,text,integer,uuid),public.palma_letterhead_select(uuid,text,text,text,uuid,integer) to authenticated;
