-- Shared workspace stationery. Local synthetic reference; no external asset fetch,
-- arbitrary markup, font downloads, document rendering, or statutory-field override.
create table palma_private.letterhead_versions (
 workspace_id uuid not null references public.workspaces(id),
 language text not null check(language in ('he','en','ar')),
 revision integer not null check(revision between 1 and 1000000),
 actor uuid not null references auth.users(id),operation_id uuid not null,
 layout jsonb not null,created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,language,revision),unique(workspace_id,actor,operation_id)
);
create table palma_private.letterhead_defaults (
 workspace_id uuid not null references public.workspaces(id),
 revision integer not null check(revision between 1 and 1000000),
 language text not null check(language in ('he','en','ar')),
 actor uuid not null references auth.users(id),operation_id uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,revision),unique(workspace_id,actor,operation_id)
);
alter table palma_private.letterhead_versions enable row level security;
alter table palma_private.letterhead_defaults enable row level security;
revoke all on table palma_private.letterhead_versions,palma_private.letterhead_defaults from public,anon,authenticated,service_role;
create trigger immutable before update or delete on palma_private.letterhead_versions for each row execute function palma_private.finance_immutable();
create trigger immutable before update or delete on palma_private.letterhead_defaults for each row execute function palma_private.finance_immutable();

create function palma_private.letterhead_owner(w uuid) returns boolean language sql stable security definer set search_path='' as $$
 select palma_private.is_member(w) and exists(select 1 from public.memberships where workspace_id=w and user_id=palma_private.actor() and active and role='owner')
$$;
create function palma_private.letterhead_style_valid(s jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare k text;
begin
 if not palma_private.finance_exact(s,array['font','size','color','lineHeight','align','direction','bold','underline','strike','slant','gap']) then return false;end if;
 if s->>'font' not in ('sans','serif','noto-sans','noto-serif','arial','times') or s->>'align' not in ('start','center','end','justify') or s->>'direction' not in ('rtl','ltr','auto') or s->>'slant' not in ('normal','left','right') or coalesce(s->>'color','') !~ '^#[0-9a-fA-F]{6}$' then return false;end if;
 foreach k in array array['font','color','align','direction','slant'] loop
  if jsonb_typeof(s->k) is distinct from 'string' then return false;end if;
 end loop;
 foreach k in array array['bold','underline','strike'] loop
  if jsonb_typeof(s->k) is distinct from 'boolean' then return false;end if;
 end loop;
 foreach k in array array['size','lineHeight','gap'] loop
  if jsonb_typeof(s->k) is distinct from 'number' then return false;end if;
 end loop;
 return (s->>'size')::numeric between 7 and 36 and (s->>'lineHeight')::numeric between 1 and 2.5 and (s->>'gap')::numeric between 0 and 12;
end$$;
create function palma_private.letterhead_validate(p jsonb) returns void language plpgsql immutable set search_path='' as $$
declare z text;b jsonb;r jsonb;k text;
begin
 if not palma_private.finance_exact(p,array['title','margins','header','footer']) or octet_length(p::text)>32000 then raise exception 'Invalid stationery' using errcode='22023';end if;
 if jsonb_typeof(p->'title') is distinct from 'string' or length(btrim(p->>'title')) not between 1 and 100 or p->>'title' ~ '[[:cntrl:]]' then raise exception 'Invalid title' using errcode='22023';end if;
 if not palma_private.finance_exact(p->'margins',array['top','right','bottom','left']) then raise exception 'Invalid margins' using errcode='22023';end if;
 foreach k in array array['top','right','bottom','left'] loop
  if jsonb_typeof(p->'margins'->k) is distinct from 'number' then raise exception 'Invalid margin' using errcode='22023';end if;
  if (p->'margins'->>k)::numeric not between 8 and 40 then raise exception 'Invalid margin' using errcode='22023';end if;
 end loop;
 foreach z in array array['header','footer'] loop
  b:=p->z;
  if not palma_private.finance_exact(b,array['style','rows']) or not palma_private.letterhead_style_valid(b->'style') or jsonb_typeof(b->'rows') is distinct from 'array' then raise exception 'Invalid region' using errcode='22023';end if;
  if jsonb_array_length(b->'rows')>24 then raise exception 'Too many fields' using errcode='22023';end if;
  for r in select value from jsonb_array_elements(b->'rows') loop
   if not palma_private.finance_exact(r,array['field','text','style']) or jsonb_typeof(r->'field') is distinct from 'string' or jsonb_typeof(r->'text') is distinct from 'string' then raise exception 'Invalid field' using errcode='22023';end if;
   if r->>'field' not in ('office-name','address','phone','mobile','email','website','fax','whatsapp','linkedin','facebook','tiktok','x','instagram','youtube','telegram','other','page-number') or length(btrim(r->>'text')) not between 1 and 240 or r->>'text' ~ '[[:cntrl:]]' then raise exception 'Invalid field value' using errcode='22023';end if;
   if r->'style'<>'null'::jsonb and not palma_private.letterhead_style_valid(r->'style') then raise exception 'Invalid field style' using errcode='22023';end if;
   if r->>'field'='page-number' and r->>'text'<>'{page}' then raise exception 'Invalid page token' using errcode='22023';end if;
  end loop;
 end loop;
end$$;
create function public.palma_letterhead_catalog(p_workspace uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d palma_private.letterhead_defaults%rowtype;v jsonb;
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select * into d from palma_private.letterhead_defaults where workspace_id=p_workspace order by revision desc limit 1;
 select coalesce(jsonb_agg(jsonb_build_object('language',q.language,'revision',q.revision,'title',q.layout->>'title') order by q.language),'[]'::jsonb) into v
 from (select distinct on(language) language,revision,layout from palma_private.letterhead_versions where workspace_id=p_workspace order by language,revision desc) q;
 return jsonb_build_object('canManage',palma_private.letterhead_owner(p_workspace),'defaultLanguage',coalesce(d.language,'he'),'defaultRevision',coalesce(d.revision,0),'templates',v);
end$$;
create function public.palma_letterhead_resolve(p_workspace uuid,p_language text default null,p_revision integer default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare l text;v palma_private.letterhead_versions%rowtype;
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_language is not null and p_language not in ('he','en','ar') or p_revision is not null and (p_language is null or p_revision not between 1 and 1000000) then raise exception 'Invalid template selection' using errcode='22023';end if;
 l:=coalesce(p_language,public.palma_letterhead_catalog(p_workspace)->>'defaultLanguage');
 select * into v from palma_private.letterhead_versions where workspace_id=p_workspace and language=l and (p_revision is null or revision=p_revision) order by revision desc limit 1;
 if not found then return jsonb_build_object('status','missing','language',l,'revision',0);end if;
 return jsonb_build_object('status','saved','language',l,'revision',v.revision,'layout',v.layout,'digest',encode(sha256(convert_to(v.layout::text,'UTF8')),'hex'));
end$$;
create function public.palma_letterhead_save(p_workspace uuid,p_language text,p_expected integer,p_operation uuid,p_layout jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();n integer;v palma_private.letterhead_versions%rowtype;
begin
 if not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_language is null or p_language not in ('he','en','ar') or p_expected is null or p_expected not between 0 and 999999 or p_operation is null then raise exception 'Invalid save' using errcode='22023';end if;
 perform palma_private.letterhead_validate(p_layout);
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role='owner' for share;
 if not found or not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select * into v from palma_private.letterhead_versions where workspace_id=p_workspace and actor=u and operation_id=p_operation;
 if found then
  if (v.language,v.revision,v.layout) is distinct from (p_language,p_expected+1,p_layout) then raise exception 'Operation mismatch' using errcode='22023';end if;
  return public.palma_letterhead_resolve(p_workspace,p_language,v.revision)||jsonb_build_object('replayed',true);
 end if;
 select coalesce(max(revision),0) into n from palma_private.letterhead_versions where workspace_id=p_workspace and language=p_language;
 if n<>p_expected then return jsonb_build_object('status','conflict','revision',n);end if;
 insert into palma_private.letterhead_versions(workspace_id,language,revision,actor,operation_id,layout) values(p_workspace,p_language,n+1,u,p_operation,p_layout);
 return public.palma_letterhead_resolve(p_workspace,p_language,n+1)||jsonb_build_object('replayed',false);
end$$;
create function public.palma_letterhead_default(p_workspace uuid,p_language text,p_expected integer,p_operation uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();n integer;v palma_private.letterhead_defaults%rowtype;
begin
 if not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_language is null or p_language not in ('he','en','ar') or p_expected is null or p_expected not between 0 and 999999 or p_operation is null then raise exception 'Invalid default' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role='owner' for share;
 if not found or not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select * into v from palma_private.letterhead_defaults where workspace_id=p_workspace and actor=u and operation_id=p_operation;
 if found then
  if (v.language,v.revision) is distinct from (p_language,p_expected+1) then raise exception 'Operation mismatch' using errcode='22023';end if;
  return jsonb_build_object('status','saved','language',v.language,'revision',v.revision,'replayed',true);
 end if;
 if not exists(select 1 from palma_private.letterhead_versions where workspace_id=p_workspace and language=p_language) then raise exception 'Template missing' using errcode='22023';end if;
 select coalesce(max(revision),0) into n from palma_private.letterhead_defaults where workspace_id=p_workspace;
 if n<>p_expected then return jsonb_build_object('status','conflict','revision',n);end if;
 insert into palma_private.letterhead_defaults(workspace_id,revision,language,actor,operation_id) values(p_workspace,n+1,p_language,u,p_operation);
 return jsonb_build_object('status','saved','language',p_language,'revision',n+1,'replayed',false);
end$$;
revoke all on function palma_private.letterhead_owner(uuid),palma_private.letterhead_style_valid(jsonb),palma_private.letterhead_validate(jsonb),public.palma_letterhead_catalog(uuid),public.palma_letterhead_resolve(uuid,text,integer),public.palma_letterhead_save(uuid,text,integer,uuid,jsonb),public.palma_letterhead_default(uuid,text,integer,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_letterhead_catalog(uuid),public.palma_letterhead_resolve(uuid,text,integer),public.palma_letterhead_save(uuid,text,integer,uuid,jsonb),public.palma_letterhead_default(uuid,text,integer,uuid) to authenticated;
