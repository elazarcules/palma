-- Synthetic connected reference: versioned commercial templates, not signed
-- agreements, active rates, legal eligibility or authorization to post.
-- No workspace admin inherits finance access. Provision entities and grants
-- only through a trusted migration/operator until a reviewed grant workflow exists.
create table palma_private.finance_entities (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id),
 label text not null check(length(btrim(label)) between 1 and 120),
 active boolean not null default true,
 unique(workspace_id,id)
);
create table palma_private.finance_terms_grants (
 workspace_id uuid not null,
 entity_id uuid not null,
 actor uuid not null,
 permission text not null check(permission in ('read','edit')),
 active boolean not null default true,
 primary key(entity_id,actor),
 foreign key(workspace_id,entity_id) references palma_private.finance_entities(workspace_id,id),
 foreign key(workspace_id,actor) references public.memberships(workspace_id,user_id)
);
create table palma_private.finance_term_objects (
 id uuid primary key default gen_random_uuid(),
 entity_id uuid not null references palma_private.finance_entities(id),
 kind text not null check(kind in ('rate-card','fee-template')),
 unique(entity_id,id)
);
create table palma_private.finance_term_versions (
 entity_id uuid not null,
 object_id uuid not null,
 version integer not null check(version between 1 and 1000000),
 title text not null check(length(btrim(title)) between 1 and 120),
 effective_from date not null,
 effective_until date,
 terms jsonb not null,
 state text not null default 'draft' check(state='draft'),
 actor uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 primary key(object_id,version),
 foreign key(entity_id,object_id) references palma_private.finance_term_objects(entity_id,id),
 check(effective_until is null or effective_until>effective_from)
);
create table palma_private.finance_term_operations (
 actor uuid not null references auth.users(id),
 operation_id uuid not null,
 entity_id uuid not null references palma_private.finance_entities(id),
 request jsonb not null,
 response jsonb not null,
 primary key(actor,operation_id)
);
do $$ declare t text;begin
 foreach t in array array['finance_entities','finance_terms_grants','finance_term_objects','finance_term_versions','finance_term_operations'] loop
  execute format('alter table palma_private.%I enable row level security',t);
  execute format('revoke all on table palma_private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;
create function palma_private.finance_immutable() returns trigger
language plpgsql set search_path='' as $$begin
 raise exception 'Immutable commercial version' using errcode='55000';
end$$;
create trigger finance_version_immutable before update or delete on palma_private.finance_term_versions
 for each row execute function palma_private.finance_immutable();
create trigger finance_operation_immutable before update or delete on palma_private.finance_term_operations
 for each row execute function palma_private.finance_immutable();

-- Strict numeric JSON: no coercion of strings, decimals or exponent overflow.
create function palma_private.finance_uint(v jsonb,lo numeric,hi numeric) returns boolean
language plpgsql immutable set search_path='' as $$declare n numeric;begin
 if jsonb_typeof(v) is distinct from 'number' then return false;end if;
 n:=(v#>>'{}')::numeric;
 return n=trunc(n) and n between lo and hi;
end$$;
create function palma_private.finance_exact(v jsonb,keys text[]) returns boolean
language plpgsql immutable set search_path='' as $$begin
 if jsonb_typeof(v) is distinct from 'object' then return false;end if;
 return v ?& keys and (select count(*) from jsonb_object_keys(v))=cardinality(keys);
end$$;
-- Template parameters only. No client names, source records, computed charges,
-- arbitrary payloads, free-form formulas, or claims of approved tax treatment.
create function palma_private.finance_terms_valid(k text,v jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare r jsonb; seen text[]:='{}'; ident text;
begin
 if pg_column_size(v)>32768 or not palma_private.finance_exact(v,array['currency','items'])
 or v->'currency' is distinct from '"ILS"'::jsonb or jsonb_typeof(v->'items') is distinct from 'array' then return false;end if;
 if jsonb_array_length(v->'items') not between 1 and 32 then return false;end if;
 for r in select value from jsonb_array_elements(v->'items') loop
  if k='rate-card' then
   if not palma_private.finance_exact(r,array['level','key','rate','unit','rounding'])
    or jsonb_typeof(r->'level') is distinct from 'string' or r->>'level' not in ('default','role','person','activity')
    or jsonb_typeof(r->'key') is distinct from 'string' or r->>'key' !~ '^[A-Za-z0-9_.-]{1,80}$'
    or not palma_private.finance_uint(r->'rate',1,1000000000000)
    or not palma_private.finance_uint(r->'unit',1,60) or (r->>'unit')::numeric not in (1,6,15,30,60)
    or jsonb_typeof(r->'rounding') is distinct from 'string' or r->>'rounding' not in ('up','down','nearest') then return false;end if;
   ident:=(r->>'level')||':'||(r->>'key');
   if r->>'level'='default' and r->>'key'<>'default' then return false;end if;
  elsif k='fee-template' then
   if jsonb_typeof(r->'id') is distinct from 'string' or r->>'id' !~ '^[A-Za-z0-9_.-]{1,80}$' then return false;end if;
   ident:=r->>'id';
   case r->>'kind'
    when 'hourly' then
     if not palma_private.finance_exact(r,array['id','kind','unit','rounding'])
      or not palma_private.finance_uint(r->'unit',1,60) or (r->>'unit')::numeric not in (1,6,15,30,60)
      or jsonb_typeof(r->'rounding') is distinct from 'string' or r->>'rounding' not in ('up','down','nearest') then return false;end if;
    when 'fixed' then
     if not palma_private.finance_exact(r,array['id','kind','amount']) or not palma_private.finance_uint(r->'amount',0,1000000000000) then return false;end if;
    when 'retainer' then
     if not palma_private.finance_exact(r,array['id','kind','amount','includedMinutes','overageRate'])
      or not palma_private.finance_uint(r->'amount',0,1000000000000) or not palma_private.finance_uint(r->'includedMinutes',0,100000)
      or not palma_private.finance_uint(r->'overageRate',1,1000000000000) then return false;end if;
    when 'success' then
     -- No success event or approval is stored. This is an inert proposal.
     if not palma_private.finance_exact(r,array['id','kind','basisPoints']) or not palma_private.finance_uint(r->'basisPoints',0,10000) then return false;end if;
    when 'pro-bono' then
     if not palma_private.finance_exact(r,array['id','kind']) then return false;end if;
    else return false;
   end case;
  else return false;end if;
  if ident=any(seen) then return false;end if;
  seen:=array_append(seen,ident);
 end loop;
 return true;
exception when invalid_text_representation or numeric_value_out_of_range then return false;
end$$;
-- Recheck live membership and explicit entity grant. No inherited owner/admin access.
create function palma_private.finance_terms_access(w uuid,e uuid,editing boolean) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from palma_private.finance_entities x
 join palma_private.finance_terms_grants g on g.workspace_id=x.workspace_id and g.entity_id=x.id
 join public.memberships m on m.workspace_id=g.workspace_id and m.user_id=g.actor
 where x.workspace_id=w and x.id=e and x.active and g.actor=palma_private.actor()
 and m.active and g.active and (not editing or g.permission='edit'))
$$;
create function public.palma_finance_term_save(p_workspace uuid,p_entity uuid,p_object uuid,p_operation uuid,p_expected integer,p_kind text,p_title text,p_from date,p_until date,p_terms jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); req jsonb; prior palma_private.finance_term_operations%rowtype;
 obj palma_private.finance_term_objects%rowtype; v integer; result jsonb;
begin
 if u is null or not palma_private.finance_terms_access(p_workspace,p_entity,true) then raise exception 'Access denied' using errcode='42501';end if;
 if p_operation is null or p_expected is null or p_expected not between 0 and 999999
 or p_kind is null or p_kind not in ('rate-card','fee-template') or p_title is null or length(btrim(p_title)) not between 1 and 120
 or p_from is null or not isfinite(p_from) or (p_until is not null and (not isfinite(p_until) or p_until<=p_from))
 or ((p_object is null) is distinct from (p_expected=0))
 or p_terms is null or not palma_private.finance_terms_valid(p_kind,p_terms) then raise exception 'Invalid commercial draft' using errcode='22023';end if;
 -- Serialize retries across entities and changes within the entity. Lock live
 -- authorization rows so a revocation is ordered before or after this write.
 perform pg_advisory_xact_lock(hashtextextended('palma.finance.actor:'||u::text,0));
 perform pg_advisory_xact_lock(hashtextextended('palma.finance.entity:'||p_entity::text,0));
 perform 1 from palma_private.finance_entities x join palma_private.finance_terms_grants g on g.workspace_id=x.workspace_id and g.entity_id=x.id
 join public.memberships m on m.workspace_id=g.workspace_id and m.user_id=g.actor
 where x.workspace_id=p_workspace and x.id=p_entity and x.active and g.actor=u and g.active and g.permission='edit' and m.active for share of x,g,m;
 if not found or palma_private.actor() is distinct from u then raise exception 'Access denied' using errcode='42501';end if;
 req:=jsonb_build_object('workspace',p_workspace,'entity',p_entity,'object',p_object,'expected',p_expected,'kind',p_kind,'title',btrim(p_title),'from',p_from,'until',p_until,'terms',p_terms);
 select * into prior from palma_private.finance_term_operations where actor=u and operation_id=p_operation;
 if found then
  if prior.request is distinct from req then raise exception 'Operation mismatch' using errcode='22023';end if;
  return prior.response||jsonb_build_object('replayed',true);
 end if;
 if p_object is null then
  insert into palma_private.finance_term_objects(entity_id,kind) values(p_entity,p_kind) returning * into obj;v:=0;
 else
  select * into obj from palma_private.finance_term_objects where entity_id=p_entity and id=p_object and kind=p_kind;
  if not found then raise exception 'Object unavailable' using errcode='42501';end if;
  select max(version) into v from palma_private.finance_term_versions where object_id=obj.id and entity_id=p_entity;
 end if;
 if v is distinct from p_expected then return jsonb_build_object('status','conflict');end if;
 insert into palma_private.finance_term_versions(entity_id,object_id,version,title,effective_from,effective_until,terms,actor)
 values(p_entity,obj.id,v+1,btrim(p_title),p_from,p_until,p_terms,u);
 result:=jsonb_build_object('status','saved','object',obj.id,'version',v+1,'state','draft','postable',false,'replayed',false);
 insert into palma_private.finance_term_operations values(u,p_operation,p_entity,req,result);
 return result;
end$$;
-- Explicit version history, bounded by keyset cursor. No active-rate resolver.
create function public.palma_finance_term_history(p_workspace uuid,p_entity uuid,p_object uuid,p_before integer default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not palma_private.finance_terms_access(p_workspace,p_entity,false) then raise exception 'Access denied' using errcode='42501';end if;
 if not exists(select 1 from palma_private.finance_term_objects where entity_id=p_entity and id=p_object) then raise exception 'Object unavailable' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(v) order by v.version desc),'[]'::jsonb) into result from
 (select version,title,effective_from,effective_until,terms,state,created_at from palma_private.finance_term_versions
 where entity_id=p_entity and object_id=p_object and (p_before is null or version<p_before) order by version desc limit 50) v;
 return result;
end$$;
create function public.palma_finance_term_list(p_workspace uuid,p_entity uuid,p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not palma_private.finance_terms_access(p_workspace,p_entity,false) then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb) into result from
 (select o.id,o.kind,v.version,v.title,v.effective_from,v.effective_until,v.state
 from palma_private.finance_term_objects o cross join lateral
 (select x.version,x.title,x.effective_from,x.effective_until,x.state from palma_private.finance_term_versions x
 where x.object_id=o.id and x.entity_id=o.entity_id order by x.version desc limit 1) v
 where o.entity_id=p_entity and (p_after is null or o.id>p_after) order by o.id limit 50) q;
 return result;
end$$;
revoke all on function palma_private.finance_immutable(),palma_private.finance_uint(jsonb,numeric,numeric),palma_private.finance_exact(jsonb,text[]),palma_private.finance_terms_valid(text,jsonb),palma_private.finance_terms_access(uuid,uuid,boolean) from public,anon,authenticated,service_role;
revoke all on function public.palma_finance_term_save(uuid,uuid,uuid,uuid,integer,text,text,date,date,jsonb),public.palma_finance_term_history(uuid,uuid,uuid,integer),public.palma_finance_term_list(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_finance_term_save(uuid,uuid,uuid,uuid,integer,text,text,date,date,jsonb),public.palma_finance_term_history(uuid,uuid,uuid,integer),public.palma_finance_term_list(uuid,uuid,uuid) to authenticated;

-- Discovery is permission-filtered, including entity labels. A workspace
-- member without any explicit grant receives an empty list.
create function public.palma_finance_term_entities(p_workspace uuid,p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb) into result from
 (select e.id,e.label,g.permission from palma_private.finance_entities e
 join palma_private.finance_terms_grants g on g.workspace_id=e.workspace_id and g.entity_id=e.id
 where e.workspace_id=p_workspace and e.active and g.active and g.actor=palma_private.actor()
 and (p_after is null or e.id>p_after) order by e.id limit 50) q;
 return result;
end$$;
revoke all on function public.palma_finance_term_entities(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_finance_term_entities(uuid,uuid) to authenticated;
