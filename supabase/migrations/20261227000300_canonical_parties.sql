-- Local synthetic reference: workspace-scoped canonical party identities.
-- Legacy intake names are evidence, not an identity matching algorithm.
-- No tax status, national ID, payment authority or conflict clearance inferred.
create table palma_private.parties (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id),
 display_name text not null check(length(btrim(display_name)) between 1 and 160 and display_name !~ '[[:cntrl:]]'),
 kind text not null check(kind in ('unspecified','individual','organization')),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 unique(workspace_id,id)
);
create table palma_private.party_grants (
 workspace_id uuid not null,
 party_id uuid not null,
 user_id uuid not null,
 permission text not null check(permission in ('read','link')),
 active boolean not null default true,
 primary key(workspace_id,party_id,user_id),
 foreign key(workspace_id,party_id) references palma_private.parties(workspace_id,id),
 foreign key(workspace_id,user_id) references public.memberships(workspace_id,user_id)
);
create table palma_private.matter_parties (
 workspace_id uuid not null,
 matter_id uuid not null,
 party_id uuid not null,
 role text not null check(role in ('client','payer','service-recipient','beneficiary','opposing-party','other')),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,matter_id,party_id,role),
 foreign key(workspace_id,matter_id) references public.matters(workspace_id,id),
 foreign key(workspace_id,party_id) references palma_private.parties(workspace_id,id)
);
create index matter_parties_party_idx on palma_private.matter_parties(workspace_id,party_id,matter_id);
create table palma_private.intake_party_origins (
 workspace_id uuid not null,matter_id uuid not null,party_id uuid not null,
 primary key(workspace_id,matter_id),
 unique(workspace_id,party_id),
 foreign key(workspace_id,matter_id) references public.matter_intakes(workspace_id,matter_id),
 foreign key(workspace_id,party_id) references palma_private.parties(workspace_id,id)
);
create table palma_private.party_operations (
 workspace_id uuid not null references public.workspaces(id),
 actor uuid not null references auth.users(id),operation_id uuid not null,
 request jsonb not null,response jsonb not null,
 created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,actor,operation_id)
);
do $$declare t text;begin
 foreach t in array array['parties','party_grants','matter_parties','intake_party_origins','party_operations'] loop
  execute format('alter table palma_private.%I enable row level security',t);
  execute format('revoke all on table palma_private.%I from public,anon,authenticated,service_role',t);
 end loop;
 foreach t in array array['parties','matter_parties','intake_party_origins','party_operations'] loop
  execute format('create trigger immutable before update or delete on palma_private.%I for each row execute function palma_private.finance_immutable()',t);
 end loop;
end$$;
-- One independent identity per legacy intake. Never merge on a name.
-- No standalone grant created by migration or the compatibility trigger.
create function palma_private.materialize_intake_party(w uuid,m uuid,n text,u uuid) returns void
language plpgsql security definer set search_path='' as $$declare p uuid;begin
 perform pg_advisory_xact_lock(hashtextextended('palma.party.intake:'||w::text||':'||m::text,0));
 if exists(select 1 from palma_private.intake_party_origins where workspace_id=w and matter_id=m) then return;end if;
 insert into palma_private.parties(workspace_id,display_name,kind,created_by)
 values(w,n,'unspecified',u) returning id into p;
 insert into palma_private.intake_party_origins values(w,m,p);
 insert into palma_private.matter_parties(workspace_id,matter_id,party_id,role,created_by) values(w,m,p,'client',u);
end$$;
create function palma_private.intake_party_trigger() returns trigger
language plpgsql security definer set search_path='' as $$begin
 perform palma_private.materialize_intake_party(new.workspace_id,new.matter_id,new.client_name,new.created_by);
 return new;
end$$;
create trigger intake_party_created after insert on public.matter_intakes
 for each row execute function palma_private.intake_party_trigger();
do $$declare i record;begin
 for i in select workspace_id,matter_id,client_name,created_by from public.matter_intakes loop
 perform palma_private.materialize_intake_party(i.workspace_id,i.matter_id,i.client_name,i.created_by);
 end loop;
end$$;
-- Reading a party via a readable matter does not expose its other matters.
-- Link authority is explicit and distinct from matter-derived visibility.
create function palma_private.party_can_read(w uuid,p uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select palma_private.is_member(w) and exists(select 1 from palma_private.parties x where x.workspace_id=w and x.id=p)
 and (exists(select 1 from palma_private.party_grants g where g.workspace_id=w and g.party_id=p and g.user_id=palma_private.actor() and g.active)
 or exists(select 1 from palma_private.matter_parties l where l.workspace_id=w and l.party_id=p and palma_private.is_participant(w,l.matter_id)))
$$;
create function palma_private.party_can_link(w uuid,p uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select palma_private.is_member(w) and exists(select 1 from palma_private.party_grants g where g.workspace_id=w and g.party_id=p and g.user_id=palma_private.actor() and g.active and g.permission='link')
$$;
create function palma_private.party_matter_can_link(w uuid,m uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select palma_private.is_participant(w,m) and exists(select 1 from public.matter_participants p where p.workspace_id=w and p.matter_id=m and p.user_id=palma_private.actor() and p.can_share)
$$;
-- Strict command shape; create a standalone party, create and attach to an
-- existing matter, link an existing party, or create a matter for that party.
-- Existing atomic intake RPC continues to work through the compatibility trigger.
create function public.palma_party_command(p_workspace uuid,p_operation uuid,p_action text,p_party uuid,p_matter uuid,p_name text,p_kind text,p_role text,p_title text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();p uuid:=p_party;m uuid:=p_matter;req jsonb;result jsonb;
 prior palma_private.party_operations%rowtype;
 n text:=btrim(p_name);t text:=btrim(p_title);
begin
 if u is null or p_workspace is null then raise exception 'Access denied' using errcode='42501';end if;
 if p_operation is null or p_action is null or p_action not in ('create','link','new-matter') then raise exception 'Invalid command' using errcode='22023';end if;
 if p_action='create' then
  if p_party is not null or n is null or length(n) not between 1 and 160 or n ~ '[[:cntrl:]]'
  or p_kind is null or p_kind not in ('unspecified','individual','organization') or p_title is not null
  or ((p_matter is null) is distinct from (p_role is null)) then raise exception 'Invalid party' using errcode='22023';end if;
 elsif p_action='link' then
  if p_party is null or p_matter is null or p_name is not null or p_kind is not null or p_role is null or p_title is not null then raise exception 'Invalid link' using errcode='22023';end if;
 else
  if p_party is null or p_matter is not null or p_name is not null or p_kind is not null or p_role is null
  or t is null or length(t) not between 1 and 240 or t ~ '[[:cntrl:]]' then raise exception 'Invalid matter' using errcode='22023';end if;
 end if;
 if p_role is not null and p_role not in ('client','payer','service-recipient','beneficiary','opposing-party','other') then raise exception 'Invalid role' using errcode='22023';end if;
 -- Use the membership row and explicit grant/participant locks before write.
 -- Scope lock serializes these commands; denial insertion elsewhere still needs
 -- dedicated concurrent verification before production.
 perform pg_advisory_xact_lock(hashtextextended('palma.party.workspace:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role in ('owner','admin','lawyer') for share;
 if not found or palma_private.actor() is distinct from u then raise exception 'Access denied' using errcode='42501';end if;
 if p is not null then
  perform 1 from palma_private.party_grants where workspace_id=p_workspace and party_id=p and user_id=u and active and permission='link' for share;
  if not found then raise exception 'Access denied' using errcode='42501';end if;
 end if;
 if m is not null then
  perform 1 from public.matter_participants where workspace_id=p_workspace and matter_id=m and user_id=u and can_share for share;
  if not found or not palma_private.party_matter_can_link(p_workspace,m) then raise exception 'Access denied' using errcode='42501';end if;
 end if;
 req:=jsonb_build_object('action',p_action,'party',p_party,'matter',p_matter,'name',n,'kind',p_kind,'role',p_role,'title',t);
 select * into prior from palma_private.party_operations where workspace_id=p_workspace and actor=u and operation_id=p_operation;
 if found then
  if prior.request is distinct from req then raise exception 'Operation mismatch' using errcode='22023';end if;
  p:=(prior.response->>'party')::uuid;m:=(prior.response->>'matter')::uuid;
  if not palma_private.party_can_link(p_workspace,p) or (m is not null and not palma_private.party_matter_can_link(p_workspace,m)) then raise exception 'Access denied' using errcode='42501';end if;
  return prior.response||jsonb_build_object('replayed',true);
 end if;
 if p_action='create' then
  insert into palma_private.parties(workspace_id,display_name,kind,created_by) values(p_workspace,n,p_kind,u) returning id into p;
  insert into palma_private.party_grants(workspace_id,party_id,user_id,permission) values(p_workspace,p,u,'link');
 elsif p_action='new-matter' then
  m:=public.palma_create_matter(p_workspace,t);
 end if;
 if m is not null then
  if not palma_private.party_matter_can_link(p_workspace,m) then raise exception 'Access denied' using errcode='42501';end if;
  insert into palma_private.matter_parties(workspace_id,matter_id,party_id,role,created_by)
   values(p_workspace,m,p,p_role,u) on conflict do nothing;
 end if;
 result:=jsonb_build_object('status','saved','party',p,'matter',m,'role',p_role,'replayed',false);
 insert into palma_private.party_operations(workspace_id,actor,operation_id,request,response) values(p_workspace,u,p_operation,req,result);
 return result;
end$$;
-- No counts or titles of inaccessible matters. Query windows are bounded.
create function public.palma_party_list(p_workspace uuid,p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$declare result jsonb;begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb) into result from
 (select p.id,p.display_name,p.kind,palma_private.party_can_link(p_workspace,p.id) as can_link
 from palma_private.parties p where p.workspace_id=p_workspace and (p_after is null or p.id>p_after)
 and palma_private.party_can_read(p_workspace,p.id) order by p.id limit 50) q;
 return result;
end$$;
create function public.palma_matter_party_list(p_workspace uuid,p_matter uuid,p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$declare result jsonb;begin
 if not palma_private.is_participant(p_workspace,p_matter) then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb) into result from
 (select p.id,p.display_name,p.kind,array_agg(l.role order by l.role) as roles,palma_private.party_can_link(p_workspace,p.id) as can_link
 from palma_private.matter_parties l join palma_private.parties p on p.workspace_id=l.workspace_id and p.id=l.party_id
 where l.workspace_id=p_workspace and l.matter_id=p_matter and (p_after is null or p.id>p_after)
 group by p.id,p.display_name,p.kind order by p.id limit 50) q;
 return result;
end$$;
create function public.palma_party_matter_list(p_workspace uuid,p_party uuid,p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$declare result jsonb;begin
 if not palma_private.party_can_read(p_workspace,p_party) then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb) into result from
 (select m.id,m.title,array_agg(l.role order by l.role) as roles
 from palma_private.matter_parties l join public.matters m on m.workspace_id=l.workspace_id and m.id=l.matter_id
 where l.workspace_id=p_workspace and l.party_id=p_party and (p_after is null or m.id>p_after) and palma_private.is_participant(p_workspace,m.id)
 group by m.id,m.title order by m.id limit 50) q;
 return result;
end$$;
revoke all on function palma_private.materialize_intake_party(uuid,uuid,text,uuid),palma_private.intake_party_trigger(),palma_private.party_can_read(uuid,uuid),palma_private.party_can_link(uuid,uuid),palma_private.party_matter_can_link(uuid,uuid) from public,anon,authenticated,service_role;
revoke all on function public.palma_party_command(uuid,uuid,text,uuid,uuid,text,text,text,text),public.palma_party_list(uuid,uuid),public.palma_matter_party_list(uuid,uuid,uuid),public.palma_party_matter_list(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_party_command(uuid,uuid,text,uuid,uuid,text,text,text,text),public.palma_party_list(uuid,uuid),public.palma_matter_party_list(uuid,uuid,uuid),public.palma_party_matter_list(uuid,uuid,uuid) to authenticated;
