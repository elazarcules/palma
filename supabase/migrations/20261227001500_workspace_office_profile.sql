-- Central localized public-facing office contact profile. Not statutory issuer identity.
-- Explicit copied values with pinned profile revision; saved stationery never changes implicitly.
create table palma_private.office_profile_versions(
 workspace_id uuid not null references public.workspaces(id),
 language text not null check(language in ('he','en','ar')),
 revision integer not null check(revision between 1 and 1000000),
 contacts jsonb not null,actor uuid not null references auth.users(id),operation_id uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,language,revision),unique(workspace_id,actor,operation_id)
);
alter table palma_private.office_profile_versions enable row level security;
revoke all on table palma_private.office_profile_versions from public,anon,authenticated,service_role;
create trigger immutable before update or delete on palma_private.office_profile_versions for each row execute function palma_private.finance_immutable();
create function palma_private.office_contacts_validate(p jsonb) returns void language plpgsql immutable set search_path='' as $$
declare c jsonb;
begin
 if jsonb_typeof(p) is distinct from 'array' or octet_length(p::text)>16000 then raise exception 'Invalid profile' using errcode='22023';end if;
 if jsonb_array_length(p)>48 then raise exception 'Contact limit' using errcode='22023';end if;
 for c in select value from jsonb_array_elements(p) loop
  if not palma_private.finance_exact(c,array['id','field','text']) or jsonb_typeof(c->'id') is distinct from 'string' or jsonb_typeof(c->'field') is distinct from 'string' or jsonb_typeof(c->'text') is distinct from 'string' then raise exception 'Invalid contact' using errcode='22023';end if;
  if c->>'id' !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' or c->>'field' not in ('office-name','address','phone','mobile','email','website','fax','whatsapp','linkedin','facebook','tiktok','x','instagram','youtube','telegram','other') or length(btrim(c->>'text')) not between 1 and 240 or c->>'text' ~ '[[:cntrl:]]' then raise exception 'Invalid contact value' using errcode='22023';end if;
 end loop;
 if (select count(distinct value->>'id') from jsonb_array_elements(p))<>jsonb_array_length(p) then raise exception 'Duplicate contact' using errcode='22023';end if;
end$$;
create function public.palma_office_profile_read(p_workspace uuid,p_language text,p_revision integer default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v palma_private.office_profile_versions%rowtype;
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_language is null or p_language not in ('he','en','ar') or p_revision is not null and p_revision not between 1 and 1000000 then raise exception 'Invalid profile selection' using errcode='22023';end if;
 select * into v from palma_private.office_profile_versions where workspace_id=p_workspace and language=p_language and (p_revision is null or revision=p_revision) order by revision desc limit 1;
 if not found then return jsonb_build_object('status','missing','language',p_language,'revision',0,'contacts','[]'::jsonb);end if;
 return jsonb_build_object('status','saved','language',p_language,'revision',v.revision,'contacts',v.contacts);
end$$;
create function public.palma_office_profile_save(p_workspace uuid,p_language text,p_expected integer,p_operation uuid,p_contacts jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();v palma_private.office_profile_versions%rowtype;n integer;
begin
 if not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_language is null or p_language not in ('he','en','ar') or p_expected is null or p_expected not between 0 and 999999 or p_operation is null then raise exception 'Invalid profile save' using errcode='22023';end if;
 perform palma_private.office_contacts_validate(p_contacts);
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role='owner' for share;
 if not found or not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select * into v from palma_private.office_profile_versions where workspace_id=p_workspace and actor=u and operation_id=p_operation;
 if found then
  if (v.language,v.revision,v.contacts) is distinct from (p_language,p_expected+1,p_contacts) then raise exception 'Operation mismatch' using errcode='22023';end if;
  return public.palma_office_profile_read(p_workspace,p_language,v.revision)||jsonb_build_object('replayed',true);
 end if;
 select coalesce(max(revision),0) into n from palma_private.office_profile_versions where workspace_id=p_workspace and language=p_language;
 if n<>p_expected then return jsonb_build_object('status','conflict','revision',n);end if;
 insert into palma_private.office_profile_versions(workspace_id,language,revision,contacts,actor,operation_id) values(p_workspace,p_language,n+1,p_contacts,u,p_operation);
 return public.palma_office_profile_read(p_workspace,p_language,n+1)||jsonb_build_object('replayed',false);
end$$;
-- Validate optional source reference without relaxing the existing layout validator.
-- Pinned text must match the referenced contact in this workspace and language.
create function palma_private.letterhead_profile_validate(w uuid,l text,p jsonb) returns void language plpgsql stable set search_path='' as $$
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
    if not palma_private.finance_exact(ref,array['id','revision']) or jsonb_typeof(ref->'id') is distinct from 'string' or jsonb_typeof(ref->'revision') is distinct from 'number' or ref->>'revision' !~ '^[0-9]{1,7}$' then raise exception 'Invalid profile reference' using errcode='22023';end if;
    n:=(ref->>'revision')::integer;
    if n not between 1 and 1000000 then raise exception 'Invalid profile revision' using errcode='22023';end if;
    select x.value into c from palma_private.office_profile_versions v cross join lateral jsonb_array_elements(v.contacts) x where v.workspace_id=w and v.language=l and v.revision=n and x.value->>'id'=ref->>'id';
    if not found or (c->>'field',c->>'text') is distinct from (r->>'field',r->>'text') then raise exception 'Profile reference mismatch' using errcode='22023';end if;
   end if;
   rows:=rows||jsonb_build_array(r-'profile');
  end loop;
  clean:=jsonb_set(clean,array[z,'rows'],rows);
 end loop;
 perform palma_private.letterhead_validate(clean);
end$$;
create or replace function public.palma_letterhead_save(p_workspace uuid,p_language text,p_expected integer,p_operation uuid,p_layout jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();n integer;v palma_private.letterhead_versions%rowtype;
begin
 if not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_language is null or p_language not in ('he','en','ar') or p_expected is null or p_expected not between 0 and 999999 or p_operation is null then raise exception 'Invalid save' using errcode='22023';end if;
 perform palma_private.letterhead_profile_validate(p_workspace,p_language,p_layout);
 perform palma_private.letterhead_logos_validate(p_workspace,p_layout);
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
 if n<>p_expected then return jsonb_build_object('status','conflict','revision',n);end if;
 if n>0 and (v.language,v.family) is distinct from (p_language,p_family) then raise exception 'Clone to change language or family' using errcode='22023';end if;
 if n=0 and (select count(distinct template_id) from palma_private.letterhead_named_versions where workspace_id=p_workspace)>=60 then raise exception 'Template quota reached' using errcode='22023';end if;
 insert into palma_private.letterhead_named_versions(workspace_id,template_id,language,family,revision,layout,actor,operation_id) values(p_workspace,p_template,p_language,p_family,n+1,p_layout,u,p_operation);
 return public.palma_letterhead_named_read(p_workspace,p_template,n+1)||jsonb_build_object('replayed',false);
end$$;

revoke all on function palma_private.office_contacts_validate(jsonb),palma_private.letterhead_profile_validate(uuid,text,jsonb),public.palma_office_profile_read(uuid,text,integer),public.palma_office_profile_save(uuid,text,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.palma_office_profile_read(uuid,text,integer),public.palma_office_profile_save(uuid,text,integer,uuid,jsonb) to authenticated;
