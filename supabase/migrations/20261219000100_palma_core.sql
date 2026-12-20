-- Greenfield development schema. No legacy data migration.
create schema if not exists palma_private;
revoke all on schema palma_private from public, anon, authenticated;
grant usage on schema palma_private to authenticated;
create extension if not exists pgcrypto with schema extensions;

create table public.workspaces (
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(btrim(name)) between 1 and 160),
 kind text not null check (kind in ('personal','firm','project')),
 personal_owner uuid references auth.users(id),
 created_at timestamptz not null default now(),
 check ((kind = 'personal') = (personal_owner is not null))
);
create unique index workspace_personal_unique on public.workspaces(personal_owner) where kind='personal';

create table public.memberships (
 workspace_id uuid not null references public.workspaces(id),
 user_id uuid not null references auth.users(id),
 role text not null check (role in ('owner','admin','lawyer','staff')),
 active boolean not null default true,
 primary key(workspace_id,user_id)
);

create table public.matters (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id),
 title text not null check (length(btrim(title)) between 1 and 240),
 created_at timestamptz not null default now(),
 unique(workspace_id,id)
);

create table public.matter_participants (
 workspace_id uuid not null,
 matter_id uuid not null,
 user_id uuid not null,
 can_share boolean not null default false,
 primary key(workspace_id,matter_id,user_id),
 foreign key(workspace_id,matter_id) references public.matters(workspace_id,id),
 foreign key(workspace_id,user_id) references public.memberships(workspace_id,user_id)
);

-- Metadata only. Actual immutable document bytes/version/storage policy are a separate gate.
create table public.resources (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 matter_id uuid not null,
 kind text not null check (kind in ('document','task')),
 title text not null check (length(btrim(title)) between 1 and 240),
 assignee_id uuid,
 status text not null default 'open' check (status in ('open','completed')),
 created_at timestamptz not null default now(),
 unique(workspace_id,id),
 foreign key(workspace_id,matter_id) references public.matters(workspace_id,id),
 foreign key(workspace_id,matter_id,assignee_id) references public.matter_participants(workspace_id,matter_id,user_id),
 check (kind='task' or (assignee_id is null and status='open'))
);

create table palma_private.matter_denials (
 workspace_id uuid not null,
 matter_id uuid not null,
 user_id uuid not null references auth.users(id),
 primary key(workspace_id,matter_id,user_id),
 foreign key(workspace_id,matter_id) references public.matters(workspace_id,id)
);
create table palma_private.resource_denials (
 workspace_id uuid not null,
 resource_id uuid not null,
 user_id uuid not null references auth.users(id),
 primary key(workspace_id,resource_id,user_id),
 foreign key(workspace_id,resource_id) references public.resources(workspace_id,id)
);
create table palma_private.object_grants (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 resource_id uuid not null,
 grantor uuid not null references auth.users(id),
 recipient_email text not null,
 recipient_id uuid references auth.users(id),
 action text not null check(action in ('read','complete')),
 expires_at timestamptz not null,
 state text not null default 'pending' check(state in ('pending','active','revoked')),
 foreign key(workspace_id,resource_id) references public.resources(workspace_id,id),
 check(state <> 'active' or recipient_id is not null)
);
create index object_grant_lookup on palma_private.object_grants(recipient_id,workspace_id,resource_id,state);
create table palma_private.invitations (
 grant_id uuid primary key references palma_private.object_grants(id),
 token_hash bytea not null unique,
 expires_at timestamptz not null,
 consumed_at timestamptz
);
create table palma_private.audit_events (
 id bigint generated always as identity primary key,
 workspace_id uuid not null references public.workspaces(id),
 actor uuid not null references auth.users(id),
 action text not null,
 object_id uuid not null,
 created_at timestamptz not null default now()
);
create table palma_private.outbox (
 id bigint generated always as identity primary key,
 workspace_id uuid not null references public.workspaces(id),
 action text not null,
 object_id uuid not null,
 created_at timestamptz not null default now()
);

-- Private helpers: derive identity from the JWT, never a supplied user id.
create function palma_private.actor() returns uuid
language sql stable security definer set search_path = '' as $$
 select id from auth.users where id=auth.uid() and email_confirmed_at is not null
$$;
create function palma_private.is_member(w uuid) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.memberships m where m.workspace_id=w and m.user_id=palma_private.actor() and m.active)
$$;
create function palma_private.is_participant(w uuid, m_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
 select palma_private.is_member(w)
 and exists(select 1 from public.matter_participants p where p.workspace_id=w and p.matter_id=m_id and p.user_id=palma_private.actor())
 and not exists(select 1 from palma_private.matter_denials d where d.workspace_id=w and d.matter_id=m_id and d.user_id=palma_private.actor())
$$;
create function palma_private.can_resource(w uuid, r_id uuid, requested text) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(
  select 1 from public.resources r
  where r.workspace_id=w and r.id=r_id and palma_private.actor() is not null
  and not exists(select 1 from palma_private.matter_denials d where d.workspace_id=w and d.matter_id=r.matter_id and d.user_id=palma_private.actor())
  and not exists(select 1 from palma_private.resource_denials d where d.workspace_id=w and d.resource_id=r_id and d.user_id=palma_private.actor())
  and (
   (palma_private.is_participant(w,r.matter_id) and
    (requested='read' or (requested='complete' and r.kind='task' and r.assignee_id=palma_private.actor())))
   or exists(select 1 from palma_private.object_grants g where g.workspace_id=w and g.resource_id=r_id
     and g.recipient_id=palma_private.actor() and g.state='active' and g.expires_at>statement_timestamp()
     and (requested='read' or (requested='complete' and g.action='complete' and r.kind='task')))
  )
 )
$$;
create function palma_private.can_share(w uuid,r_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
 select palma_private.can_resource(w,r_id,'read') and exists(
 select 1 from public.resources r join public.matter_participants p
 on p.workspace_id=r.workspace_id and p.matter_id=r.matter_id
 where r.workspace_id=w and r.id=r_id and p.user_id=palma_private.actor() and p.can_share
 and palma_private.is_participant(w,r.matter_id))
$$;
create function palma_private.record_event(w uuid, a text, obj uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
 insert into palma_private.audit_events(workspace_id,actor,action,object_id) values(w,palma_private.actor(),a,obj);
 insert into palma_private.outbox(workspace_id,action,object_id) values(w,a,obj);
end
$$;

-- No direct business writes, even when authenticated. RLS is also enabled on private tables.
do $$
declare t text;
begin
 foreach t in array array['workspaces','memberships','matters','matter_participants','resources'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on table public.%I from public, anon, authenticated',t);
 end loop;
 foreach t in array array['matter_denials','resource_denials','object_grants','invitations','audit_events','outbox'] loop
  execute format('alter table palma_private.%I enable row level security',t);
  execute format('revoke all on table palma_private.%I from public, anon, authenticated',t);
 end loop;
end $$;
grant select on public.workspaces,public.memberships,public.matters,public.matter_participants,public.resources to authenticated;
create policy workspace_member_read on public.workspaces for select to authenticated using(palma_private.is_member(id));
create policy membership_self_read on public.memberships for select to authenticated using(user_id=palma_private.actor() and active);
create policy matter_participant_read on public.matters for select to authenticated using(palma_private.is_participant(workspace_id,id));
create policy participant_self_read on public.matter_participants for select to authenticated using(user_id=palma_private.actor() and palma_private.is_participant(workspace_id,matter_id));
create policy resource_read on public.resources for select to authenticated using(palma_private.can_resource(workspace_id,id,'read'));

-- RPCs use transaction-scoped writes with audit/outbox. Definer is trusted migration owner.
create function public.palma_bootstrap_personal() returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid:=palma_private.actor(); w uuid;
begin
 if u is null then raise exception 'Authentication with confirmed email required' using errcode='42501'; end if;
 -- Serialize concurrent bootstrap for this identity.
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 select id into w from public.workspaces where personal_owner=u and kind='personal';
 if w is not null then return w; end if;
 insert into public.workspaces(name,kind,personal_owner) values('Personal workspace','personal',u) returning id into w;
 insert into public.memberships(workspace_id,user_id,role) values(w,u,'owner');
 perform palma_private.record_event(w,'workspace.created',w);
 return w;
end $$;

create function public.palma_create_workspace(p_name text, p_kind text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid:=palma_private.actor(); w uuid;
begin
 if u is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_kind is null or p_kind not in ('firm','project') then raise exception 'Invalid workspace kind' using errcode='22023'; end if;
 insert into public.workspaces(name,kind) values(p_name,p_kind) returning id into w;
 insert into public.memberships(workspace_id,user_id,role) values(w,u,'owner');
 perform palma_private.record_event(w,'workspace.created',w);
 return w;
end $$;

create function public.palma_create_matter(p_workspace uuid,p_title text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid:=palma_private.actor(); m uuid;
begin
 if not exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role in ('owner','admin','lawyer')) then
 raise exception 'Access denied' using errcode='42501'; end if;
 insert into public.matters(workspace_id,title) values(p_workspace,p_title) returning id into m;
 insert into public.matter_participants(workspace_id,matter_id,user_id,can_share) values(p_workspace,m,u,true);
 perform palma_private.record_event(p_workspace,'matter.created',m);
 return m;
end $$;

create function public.palma_create_resource(p_workspace uuid,p_matter uuid,p_kind text,p_title text,p_assignee uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r uuid;
begin
 if not palma_private.is_participant(p_workspace,p_matter) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_assignee is not null and not exists(select 1 from public.memberships m join public.matter_participants p using(workspace_id,user_id)
 where m.workspace_id=p_workspace and m.user_id=p_assignee and m.active and p.matter_id=p_matter
 and not exists(select 1 from palma_private.matter_denials d where d.workspace_id=p_workspace and d.matter_id=p_matter and d.user_id=p_assignee))
 then raise exception 'Invalid assignee' using errcode='42501'; end if;
 insert into public.resources(workspace_id,matter_id,kind,title,assignee_id) values(p_workspace,p_matter,p_kind,p_title,p_assignee) returning id into r;
 perform palma_private.record_event(p_workspace,'resource.created',r);
 return r;
end $$;

-- Returns bearer token once; no email is sent. Caller must deliver securely, never in query strings/logs.
create function public.palma_invite_object(p_workspace uuid,p_resource uuid,p_email text,p_action text,p_days integer default 7)
returns table(grant_id uuid, invitation_token text)
language plpgsql security definer set search_path = '' as $$
declare g uuid; tok text; exp timestamptz; k text;
begin
 if not palma_private.can_share(p_workspace,p_resource) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_email is null or length(btrim(p_email))>254 or btrim(p_email) !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
 or p_days is null or p_days not between 1 and 30 or p_action is null or p_action not in ('read','complete') then
 raise exception 'Invalid invitation' using errcode='22023'; end if;
 select kind into k from public.resources where workspace_id=p_workspace and id=p_resource;
 if p_action='complete' and k<>'task' then raise exception 'Invalid action' using errcode='22023'; end if;
 exp:=now()+make_interval(days=>p_days);
 tok:=encode(extensions.gen_random_bytes(32),'hex');
 insert into palma_private.object_grants(workspace_id,resource_id,grantor,recipient_email,action,expires_at)
 values(p_workspace,p_resource,palma_private.actor(),lower(btrim(p_email)),p_action,exp) returning id into g;
 insert into palma_private.invitations(grant_id,token_hash,expires_at) values(g,extensions.digest(tok,'sha256'),least(exp,now()+interval '48 hours'));
 perform palma_private.record_event(p_workspace,'grant.invited',g);
 return query select g,tok;
end $$;

create function public.palma_accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid:=palma_private.actor(); e text; g palma_private.object_grants%rowtype; i palma_private.invitations%rowtype;
begin
 if u is null or p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'Invalid invitation' using errcode='42501'; end if;
 select lower(email) into e from auth.users where id=u;
 -- Lock grant before invitation; revocation uses same order.
 select og.* into g from palma_private.object_grants og join palma_private.invitations inv on inv.grant_id=og.id
 where inv.token_hash=extensions.digest(p_token,'sha256') for update of og;
 if not found then raise exception 'Invalid invitation' using errcode='42501'; end if;
 select * into i from palma_private.invitations where grant_id=g.id for update;
 if g.state<>'pending' or g.recipient_email is distinct from e or g.expires_at<=now()
 or i.expires_at<=now() or i.consumed_at is not null then raise exception 'Invalid invitation' using errcode='42501'; end if;
 -- The grantor must still be an active, non-denied participant authorized to share.
 if not exists(select 1 from public.resources r join public.matter_participants p
 on p.workspace_id=r.workspace_id and p.matter_id=r.matter_id join public.memberships m
 on m.workspace_id=p.workspace_id and m.user_id=p.user_id
 where r.workspace_id=g.workspace_id and r.id=g.resource_id and p.user_id=g.grantor and p.can_share and m.active
 and not exists(select 1 from palma_private.matter_denials d where d.workspace_id=r.workspace_id and d.matter_id=r.matter_id and d.user_id=g.grantor)
 and not exists(select 1 from palma_private.resource_denials d where d.workspace_id=r.workspace_id and d.resource_id=r.id and d.user_id=g.grantor))
 then raise exception 'Invalid invitation' using errcode='42501'; end if;
 update palma_private.object_grants set state='active',recipient_id=u where id=g.id;
 update palma_private.invitations set consumed_at=now() where grant_id=g.id;
 perform palma_private.record_event(g.workspace_id,'grant.accepted',g.id);
 return g.resource_id;
end $$;

create function public.palma_revoke_grant(p_grant uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare g palma_private.object_grants%rowtype;
begin
 select * into g from palma_private.object_grants where id=p_grant and grantor=palma_private.actor() for update;
 if not found then raise exception 'Access denied' using errcode='42501'; end if;
 if g.state='revoked' then return; end if;
 update palma_private.object_grants set state='revoked' where id=g.id;
 perform palma_private.record_event(g.workspace_id,'grant.revoked',g.id);
end $$;

create function public.palma_complete_task(p_workspace uuid,p_resource uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare r public.resources%rowtype;
begin
 if not palma_private.can_resource(p_workspace,p_resource,'complete') then raise exception 'Access denied' using errcode='42501'; end if;
 select * into r from public.resources where workspace_id=p_workspace and id=p_resource and kind='task' for update;
 if not found then raise exception 'Access denied' using errcode='42501'; end if;
 if not palma_private.can_resource(p_workspace,p_resource,'complete') then raise exception 'Access denied' using errcode='42501'; end if;
 if r.status='completed' then return false; end if;
 update public.resources set status='completed' where id=r.id;
 perform palma_private.record_event(p_workspace,'task.completed',r.id);
 return true;
end $$;

-- Revoke default EXECUTE and expose only the RPCs and helpers necessary for RLS.
revoke all on all functions in schema palma_private from public, anon, authenticated;
grant execute on function palma_private.actor(),palma_private.is_member(uuid),palma_private.is_participant(uuid,uuid),palma_private.can_resource(uuid,uuid,text) to authenticated;
revoke all on function public.palma_bootstrap_personal(),public.palma_create_workspace(text,text),public.palma_create_matter(uuid,text),
 public.palma_create_resource(uuid,uuid,text,text,uuid),public.palma_invite_object(uuid,uuid,text,text,integer),
 public.palma_accept_invite(text),public.palma_revoke_grant(uuid),public.palma_complete_task(uuid,uuid) from public,anon,authenticated;
grant execute on function public.palma_bootstrap_personal(),public.palma_create_workspace(text,text),public.palma_create_matter(uuid,text),
 public.palma_create_resource(uuid,uuid,text,text,uuid),public.palma_invite_object(uuid,uuid,text,text,integer),
 public.palma_accept_invite(text),public.palma_revoke_grant(uuid),public.palma_complete_task(uuid,uuid) to authenticated;
