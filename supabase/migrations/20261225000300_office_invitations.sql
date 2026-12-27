-- Office invitations are distinct from resource grants. Initial invite roles are
-- intentionally limited to lawyer/staff; admin/owner elevation is a separate gate.
create table palma_private.office_invite_challenges(
 id uuid primary key default gen_random_uuid(),
 actor uuid not null references auth.users(id),
 session_id uuid not null,
 workspace_id uuid not null references public.workspaces(id),
 recipient_email text not null,
 requested_role text not null check(requested_role in ('lawyer','staff')),
 challenge text not null unique check(length(challenge) between 32 and 256 and challenge ~ '^[A-Za-z0-9_-]+$'),
 credential_ids text[] not null check(cardinality(credential_ids) between 1 and 64),
 credential_id text references palma_private.credentials(id),
 expires_at timestamptz not null,
 taken_at timestamptz,
 verified_at timestamptz,
 consumed_at timestamptz
);
create table palma_private.office_invitations(
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id),
 inviter uuid not null references auth.users(id),
 recipient_email text not null,
 requested_role text not null check(requested_role in ('lawyer','staff')),
 token_hash bytea not null unique check(octet_length(token_hash)=32),
 state text not null default 'pending' check(state in ('pending','accepted','revoked')),
 expires_at timestamptz not null,
 recipient_id uuid references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 accepted_at timestamptz,
 check((state='accepted')=(recipient_id is not null and accepted_at is not null))
);
create index office_invitation_scope_idx on palma_private.office_invitations(workspace_id,recipient_email) where state='pending';
alter table palma_private.office_invite_challenges enable row level security;
alter table palma_private.office_invitations enable row level security;
revoke all on palma_private.office_invite_challenges,palma_private.office_invitations from public,anon,authenticated,service_role;

create function palma_private.can_admin_office(a uuid,w uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.memberships m join public.workspaces x on x.id=m.workspace_id
 where m.user_id=a and m.workspace_id=w and m.active and m.role in ('owner','admin') and x.kind in ('firm','project'))
$$;
revoke all on function palma_private.can_admin_office(uuid,uuid) from public,anon,authenticated,service_role;

-- Hold the relevant admin membership row through the business transaction.
-- Call after the workspace row lock; future membership mutations must use the same order.
create function palma_private.lock_office_admin(a uuid,w uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.memberships m join public.workspaces x on x.id=m.workspace_id
 where m.user_id=a and m.workspace_id=w and m.active and m.role in ('owner','admin')
 and x.kind in ('firm','project') for share of m;
 return found;
end $$;
revoke all on function palma_private.lock_office_admin(uuid,uuid) from public,anon,authenticated,service_role;

-- These three operations are accessible only to the server-side WebAuthn verifier.
create function public.palma_begin_office_invite_challenge(p_actor uuid,p_session uuid,p_workspace uuid,p_email text,p_role text,p_challenge text,p_credentials text[])
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not palma_private.live_identity_session(p_actor,p_session) or not palma_private.can_admin_office(p_actor,p_workspace)
 then raise exception 'Verification unavailable' using errcode='42501'; end if;
 if p_email is null or length(btrim(p_email))>254 or btrim(p_email) !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
 or p_role is null or p_role not in ('lawyer','staff') or p_credentials is null or cardinality(p_credentials) not between 1 and 64
 or exists(select 1 from unnest(p_credentials) k(id) where not exists(
  select 1 from palma_private.credentials c where c.id=k.id and c.user_id=p_actor and c.revoked_at is null))
 then raise exception 'Invalid binding' using errcode='22023'; end if;
 insert into palma_private.office_invite_challenges(actor,session_id,workspace_id,recipient_email,requested_role,challenge,credential_ids,expires_at)
 values(p_actor,p_session,p_workspace,lower(btrim(p_email)),p_role,p_challenge,p_credentials,clock_timestamp()+interval '60 seconds') returning id into result;
 return result;
end $$;
create function public.palma_take_office_invite_challenge(p_actor uuid,p_session uuid,p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c palma_private.office_invite_challenges%rowtype;
begin
 if not palma_private.live_identity_session(p_actor,p_session) then raise exception 'Verification unavailable' using errcode='42501'; end if;
 update palma_private.office_invite_challenges x set taken_at=clock_timestamp()
 where x.id=p_id and x.actor=p_actor and x.session_id=p_session and x.expires_at>clock_timestamp()
 and x.taken_at is null and x.verified_at is null and palma_private.can_admin_office(p_actor,x.workspace_id)
 returning * into c;
 if not found then raise exception 'Verification unavailable' using errcode='42501'; end if;
 return jsonb_build_object('challenge',c.challenge,'credential_ids',c.credential_ids);
end $$;
create function public.palma_finish_office_invite_challenge(p_actor uuid,p_session uuid,p_id uuid,p_credential text,p_old_counter bigint,p_new_counter bigint)
returns uuid language plpgsql security definer set search_path='' as $$
declare c palma_private.office_invite_challenges%rowtype;
begin
 select * into c from palma_private.office_invite_challenges where id=p_id for update;
 if not found or c.actor is distinct from p_actor or c.session_id is distinct from p_session or c.expires_at<=clock_timestamp()
 or c.taken_at is null or c.verified_at is not null or not palma_private.live_identity_session(p_actor,p_session)
 or not palma_private.can_admin_office(p_actor,c.workspace_id) or p_credential is null or not(p_credential=any(c.credential_ids))
 then raise exception 'Verification unavailable' using errcode='42501'; end if;
 if p_old_counter is null or p_new_counter is null or p_old_counter<0 or p_new_counter>4294967295
 or not(p_new_counter>p_old_counter or (p_old_counter=0 and p_new_counter=0))
 then raise exception 'Invalid counter' using errcode='22023'; end if;
 update palma_private.credentials k set counter=p_new_counter where k.id=p_credential and k.user_id=p_actor and k.revoked_at is null and k.counter=p_old_counter;
 if not found then raise exception 'Credential unavailable' using errcode='42501'; end if;
 update palma_private.office_invite_challenges set verified_at=clock_timestamp(),credential_id=p_credential,expires_at=clock_timestamp()+interval '120 seconds' where id=c.id;
 insert into palma_private.identity_events(actor,event,credential_id) values(p_actor,'office.invitation.verified',p_credential);
 return c.id;
end $$;
revoke all on function public.palma_begin_office_invite_challenge(uuid,uuid,uuid,text,text,text,text[]),public.palma_take_office_invite_challenge(uuid,uuid,uuid),public.palma_finish_office_invite_challenge(uuid,uuid,uuid,text,bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function public.palma_begin_office_invite_challenge(uuid,uuid,uuid,text,text,text,text[]),public.palma_take_office_invite_challenge(uuid,uuid,uuid),public.palma_finish_office_invite_challenge(uuid,uuid,uuid,text,bigint,bigint) to service_role;

-- Workspace lock is the serialization boundary for future membership mutations.
-- Invitation issuance and acceptance must never add matter participants implicitly.
create function public.palma_invite_member_verified(p_workspace uuid,p_email text,p_role text,p_proof uuid)
returns table(invitation_id uuid,invitation_token text)
language plpgsql security definer set search_path='' as $$
declare a uuid:=palma_private.actor(); c palma_private.office_invite_challenges%rowtype; tok text; i uuid;
begin
 if a is null or not palma_private.can_admin_office(a,p_workspace) then raise exception 'Invitation unavailable' using errcode='42501'; end if;
 perform 1 from public.workspaces where id=p_workspace for update;
 if not palma_private.lock_office_admin(a,p_workspace) or palma_private.actor() is distinct from a
 then raise exception 'Invitation unavailable' using errcode='42501'; end if;
 select * into c from palma_private.office_invite_challenges where id=p_proof for update;
 if not found or c.actor is distinct from a or c.session_id::text is distinct from auth.jwt()->>'session_id'
 or c.workspace_id is distinct from p_workspace or c.recipient_email is distinct from lower(btrim(p_email))
 or c.requested_role is distinct from p_role or c.verified_at is null or c.consumed_at is not null or c.expires_at<=clock_timestamp()
 then raise exception 'Invitation unavailable' using errcode='42501'; end if;
 perform 1 from palma_private.credentials k where k.id=c.credential_id and k.user_id=a and k.revoked_at is null for update;
 if not found then raise exception 'Invitation unavailable' using errcode='42501'; end if;
 if exists(select 1 from palma_private.office_invitations x where x.workspace_id=p_workspace and x.recipient_email=c.recipient_email and x.state='pending' and x.expires_at>clock_timestamp())
 then raise exception 'Invitation unavailable' using errcode='42501'; end if;
 tok:=encode(extensions.gen_random_bytes(32),'hex');
 insert into palma_private.office_invitations(workspace_id,inviter,recipient_email,requested_role,token_hash,expires_at)
 values(p_workspace,a,c.recipient_email,c.requested_role,extensions.digest(tok,'sha256'),clock_timestamp()+interval '48 hours') returning id into i;
 update palma_private.office_invite_challenges set consumed_at=clock_timestamp() where id=c.id;
 perform palma_private.record_event(p_workspace,'office.invitation.created',i);
 return query select i,tok;
end $$;

create function public.palma_accept_office_invite(p_token text)
returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=palma_private.actor(); w uuid; inv palma_private.office_invitations%rowtype; e text;
begin
 if a is null or p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'Invitation unavailable' using errcode='42501'; end if;
 select workspace_id into w from palma_private.office_invitations where token_hash=extensions.digest(p_token,'sha256');
 if not found then raise exception 'Invitation unavailable' using errcode='42501'; end if;
 perform 1 from public.workspaces where id=w for update;
 select * into inv from palma_private.office_invitations where workspace_id=w and token_hash=extensions.digest(p_token,'sha256') for update;
 select lower(btrim(email)) into e from auth.users where id=a and email_confirmed_at is not null for share;
 if inv.id is null or inv.state<>'pending' or inv.expires_at<=clock_timestamp() or inv.recipient_email is distinct from e
 or not palma_private.lock_office_admin(inv.inviter,w) or palma_private.actor() is distinct from a
 then raise exception 'Invitation unavailable' using errcode='42501'; end if;
 -- Existing or disabled memberships are not elevated or reactivated by an invitation.
 insert into public.memberships(workspace_id,user_id,role) values(w,a,inv.requested_role) on conflict do nothing;
 if not found then raise exception 'Invitation unavailable' using errcode='42501'; end if;
 update palma_private.office_invitations set state='accepted',recipient_id=a,accepted_at=clock_timestamp() where id=inv.id;
 perform palma_private.record_event(w,'office.invitation.accepted',inv.id);
 return w;
end $$;
create function public.palma_revoke_office_invite(p_workspace uuid,p_invitation uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare a uuid:=palma_private.actor();
begin
 if a is null or not palma_private.can_admin_office(a,p_workspace) then raise exception 'Invitation unavailable' using errcode='42501'; end if;
 perform 1 from public.workspaces where id=p_workspace for update;
 if not palma_private.lock_office_admin(a,p_workspace) or palma_private.actor() is distinct from a
 then raise exception 'Invitation unavailable' using errcode='42501'; end if;
 update palma_private.office_invitations set state='revoked' where id=p_invitation and workspace_id=p_workspace and state='pending';
 if not found then return false; end if;
 perform palma_private.record_event(p_workspace,'office.invitation.revoked',p_invitation);
 return true;
end $$;
revoke all on function public.palma_invite_member_verified(uuid,text,text,uuid),public.palma_accept_office_invite(text),public.palma_revoke_office_invite(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_invite_member_verified(uuid,text,text,uuid),public.palma_accept_office_invite(text),public.palma_revoke_office_invite(uuid,uuid) to authenticated;
