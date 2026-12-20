-- Durable passkey state and trusted verification bridge. No browser enrollment API.
create table palma_private.credentials (
 id text primary key check(length(id) between 1 and 1024 and id ~ '^[A-Za-z0-9_-]+$'),
 user_id uuid not null references auth.users(id),
 public_key bytea not null check(octet_length(public_key) between 1 and 4096),
 counter bigint not null check(counter between 0 and 4294967295),
 created_at timestamptz not null default clock_timestamp(),
 revoked_at timestamptz
);
create index credential_owner_idx on palma_private.credentials(user_id) where revoked_at is null;
create table palma_private.enrollment_approvals (
 id uuid primary key default gen_random_uuid(),
 actor uuid not null references auth.users(id),
 session_id uuid not null,
 review_reference text not null check(length(review_reference) between 1 and 200),
 expires_at timestamptz not null,
 challenge text check(length(challenge) between 32 and 256 and challenge ~ '^[A-Za-z0-9_-]+$'),
 taken_at timestamptz,
 completed_at timestamptz
);
-- Approvals are created by a separately authorized operator (database owner only)
-- after out-of-band identity review. Never grant an approval on a session alone.
create table palma_private.identity_events (
 id bigint generated always as identity primary key,
 actor uuid not null references auth.users(id),
 event text not null,
 credential_id text not null references palma_private.credentials(id),
 created_at timestamptz not null default clock_timestamp()
);
create table palma_private.share_challenges (
 id uuid primary key default gen_random_uuid(),
 actor uuid not null references auth.users(id),
 session_id uuid not null,
 workspace_id uuid not null,
 resource_id uuid not null,
 recipient_email text not null,
 action text not null check(action in ('read','complete')),
 duration_days integer not null check(duration_days between 1 and 30),
 challenge text not null check(length(challenge) between 32 and 256 and challenge ~ '^[A-Za-z0-9_-]+$'),
 credential_ids text[] not null check(cardinality(credential_ids) between 1 and 64),
 expires_at timestamptz not null,
 taken_at timestamptz,
 completed_at timestamptz,
 foreign key(workspace_id,resource_id) references public.resources(workspace_id,id)
);
alter table palma_private.share_proofs add column credential_id text references palma_private.credentials(id);
do $$
declare t text;
begin
 foreach t in array array['credentials','enrollment_approvals','identity_events','share_challenges'] loop
 execute format('alter table palma_private.%I enable row level security',t);
 execute format('revoke all on palma_private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;

create function palma_private.live_identity_session(a uuid,s uuid) returns boolean
language sql volatile security definer set search_path='' as $$
 select exists(select 1 from auth.sessions x join auth.users u on u.id=x.user_id
 where x.id=s and x.user_id=a and u.email_confirmed_at is not null
 and (x.not_after is null or x.not_after>clock_timestamp()))
$$;
revoke all on function palma_private.live_identity_session(uuid,uuid) from public,anon,authenticated,service_role;

create function public.palma_active_credentials(p_actor uuid,p_session uuid)
returns table(id text,public_key_hex text,counter bigint)
language plpgsql security definer set search_path='' as $$
begin
 if not palma_private.live_identity_session(p_actor,p_session) then raise exception 'Session unavailable' using errcode='42501'; end if;
 return query select c.id,encode(c.public_key,'hex'),c.counter from palma_private.credentials c
 where c.user_id=p_actor and c.revoked_at is null order by c.created_at,c.id limit 65;
end $$;

create function public.palma_prepare_enrollment(p_actor uuid,p_session uuid,p_approval uuid,p_challenge text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not palma_private.live_identity_session(p_actor,p_session) then raise exception 'Session unavailable' using errcode='42501'; end if;
 if p_challenge is null then raise exception 'Missing challenge' using errcode='22023'; end if;
 update palma_private.enrollment_approvals a set challenge=p_challenge
 where a.id=p_approval and a.actor=p_actor and a.session_id=p_session and a.expires_at>clock_timestamp() and a.challenge is null;
 if not found then raise exception 'Enrollment unavailable' using errcode='42501'; end if;
end $$;

create function public.palma_take_enrollment(p_actor uuid,p_session uuid,p_approval uuid)
returns text language plpgsql security definer set search_path='' as $$
declare result text;
begin
 if not palma_private.live_identity_session(p_actor,p_session) then raise exception 'Session unavailable' using errcode='42501'; end if;
 update palma_private.enrollment_approvals a set taken_at=clock_timestamp()
 where a.id=p_approval and a.actor=p_actor and a.session_id=p_session and a.expires_at>clock_timestamp()
 and a.challenge is not null and a.taken_at is null and a.completed_at is null returning a.challenge into result;
 if not found then raise exception 'Enrollment unavailable' using errcode='42501'; end if;
 return result;
end $$;

-- Trusted registration verifier only: public key must be returned by successful
-- WebAuthn verification, never copied from unverified client fields.
create function public.palma_finish_enrollment(p_actor uuid,p_session uuid,p_approval uuid,p_credential text,p_key_hex text,p_counter bigint)
returns text language plpgsql security definer set search_path='' as $$
declare a palma_private.enrollment_approvals%rowtype;
begin
 select * into a from palma_private.enrollment_approvals where id=p_approval for update;
 if not found or a.actor is distinct from p_actor or a.session_id is distinct from p_session
 or a.expires_at<=clock_timestamp() or a.taken_at is null or a.completed_at is not null
 or not palma_private.live_identity_session(p_actor,p_session)
 then raise exception 'Enrollment unavailable' using errcode='42501'; end if;
 if p_key_hex is null or length(p_key_hex) not between 2 and 8192 or p_key_hex !~ '^[0-9a-f]+$' or length(p_key_hex)%2<>0
 then raise exception 'Invalid key' using errcode='22023'; end if;
 -- Serialize per identity to enforce a bounded active authenticator list.
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,1));
 if (select count(*) from palma_private.credentials where user_id=p_actor and revoked_at is null)>=64 then raise exception 'Credential capacity' using errcode='22023'; end if;
 insert into palma_private.credentials(id,user_id,public_key,counter) values(p_credential,p_actor,decode(p_key_hex,'hex'),p_counter);
 update palma_private.enrollment_approvals set completed_at=clock_timestamp() where id=a.id;
 insert into palma_private.identity_events(actor,event,credential_id) values(p_actor,'credential.enrolled',p_credential);
 return p_credential;
end $$;

-- Owner-only incident/recovery operation. No browser or service-role grant.
-- Independently verify the requester and record the incident before invoking.
create function palma_private.revoke_credential(p_actor uuid,p_credential text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update palma_private.credentials set revoked_at=clock_timestamp()
 where id=p_credential and user_id=p_actor and revoked_at is null;
 if not found then return false; end if;
 insert into palma_private.identity_events(actor,event,credential_id) values(p_actor,'credential.revoked',p_credential);
 return true;
end $$;
revoke all on function palma_private.revoke_credential(uuid,text) from public,anon,authenticated,service_role;

create function public.palma_begin_share_challenge(p_actor uuid,p_session uuid,p_workspace uuid,p_resource uuid,p_email text,p_action text,p_days integer,p_challenge text,p_credentials text[])
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not palma_private.live_identity_session(p_actor,p_session) then raise exception 'Session unavailable' using errcode='42501'; end if;
 if p_email is null or length(btrim(p_email))>254 or btrim(p_email) !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
 or p_action is null or p_action not in ('read','complete') or p_days is null or p_days not between 1 and 30
 or p_credentials is null or cardinality(p_credentials) not between 1 and 64
 or exists(select 1 from unnest(p_credentials) k(id) where not exists(
 select 1 from palma_private.credentials c where c.id=k.id and c.user_id=p_actor and c.revoked_at is null))
 then raise exception 'Invalid challenge binding' using errcode='22023'; end if;
 -- Trusted request adapter must already have checked resource authorization.
 -- Final share RPC independently rechecks permissions with the user's JWT.
 insert into palma_private.share_challenges(actor,session_id,workspace_id,resource_id,recipient_email,action,duration_days,challenge,credential_ids,expires_at)
 values(p_actor,p_session,p_workspace,p_resource,lower(btrim(p_email)),p_action,p_days,p_challenge,p_credentials,clock_timestamp()+interval '60 seconds') returning id into result;
 return result;
end $$;

create function public.palma_take_share_challenge(p_actor uuid,p_session uuid,p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r palma_private.share_challenges%rowtype;
begin
 if not palma_private.live_identity_session(p_actor,p_session) then raise exception 'Session unavailable' using errcode='42501'; end if;
 update palma_private.share_challenges c set taken_at=clock_timestamp()
 where c.id=p_id and c.actor=p_actor and c.session_id=p_session and c.expires_at>clock_timestamp()
 and c.taken_at is null and c.completed_at is null returning * into r;
 if not found then raise exception 'Challenge unavailable' using errcode='42501'; end if;
 return jsonb_build_object('challenge',r.challenge,'credential_ids',r.credential_ids);
end $$;

-- Called only after a successful WebAuthn signature check against the stored
-- challenge and key. Database cannot independently verify the signature.
create function public.palma_finish_share_challenge(p_actor uuid,p_session uuid,p_id uuid,p_credential text,p_old_counter bigint,p_new_counter bigint)
returns uuid language plpgsql security definer set search_path='' as $$
declare c palma_private.share_challenges%rowtype; proof uuid;
begin
 select * into c from palma_private.share_challenges where id=p_id for update;
 if not found or c.actor is distinct from p_actor or c.session_id is distinct from p_session
 or c.expires_at<=clock_timestamp() or c.taken_at is null or c.completed_at is not null
 or not palma_private.live_identity_session(p_actor,p_session)
 or p_credential is null or not (p_credential=any(c.credential_ids))
 then raise exception 'Challenge unavailable' using errcode='42501'; end if;
 if p_old_counter is null or p_new_counter is null or p_old_counter<0 or p_new_counter>4294967295
 or not (p_new_counter>p_old_counter or (p_old_counter=0 and p_new_counter=0))
 then raise exception 'Invalid counter' using errcode='22023'; end if;
 update palma_private.credentials k set counter=p_new_counter
 where k.id=p_credential and k.user_id=p_actor and k.revoked_at is null and k.counter=p_old_counter;
 if not found then raise exception 'Credential unavailable' using errcode='42501'; end if;
 proof:=public.palma_issue_share_proof(p_actor,p_session,c.id,c.workspace_id,c.resource_id,c.recipient_email,c.action,c.duration_days);
 update palma_private.share_proofs set credential_id=p_credential where id=proof;
 update palma_private.share_challenges set completed_at=clock_timestamp() where id=c.id;
 insert into palma_private.identity_events(actor,event,credential_id) values(p_actor,'share.verified',p_credential);
 return proof;
end $$;

-- Invalidate the service-facing legacy issuance route and any unbound old proof.
revoke all on function public.palma_issue_share_proof(uuid,uuid,uuid,uuid,uuid,text,text,integer) from public,anon,authenticated,service_role;
create or replace function public.palma_invite_object_verified(
 p_workspace uuid,p_resource uuid,p_email text,p_action text,p_days integer,p_proof uuid)
returns table(grant_id uuid,invitation_token text)
language plpgsql security definer set search_path='' as $$
declare p palma_private.share_proofs%rowtype;
begin
 select * into p from palma_private.share_proofs where id=p_proof for update;
 if not found or p.actor is distinct from palma_private.actor()
 or p.session_id::text is distinct from (auth.jwt()->>'session_id')
 or p.workspace_id is distinct from p_workspace or p.resource_id is distinct from p_resource
 or p.recipient_email is distinct from lower(btrim(p_email))
 or p.action is distinct from p_action or p.duration_days is distinct from p_days
 or p.consumed_at is not null or p.expires_at<=clock_timestamp()
 then raise exception 'Fresh bound verification required' using errcode='42501'; end if;
 if not exists(select 1 from auth.sessions s where s.id=p.session_id and s.user_id=p.actor
 and (s.not_after is null or s.not_after>clock_timestamp()))
 then raise exception 'Session unavailable' using errcode='42501'; end if;
 -- Lock credential to serialize revocation with the mutation.
 perform 1 from palma_private.credentials c where c.id=p.credential_id and c.user_id=p.actor and c.revoked_at is null for update;
 if not found then raise exception 'Credential unavailable' using errcode='42501'; end if;
 if not palma_private.can_share(p_workspace,p_resource)
 then raise exception 'Access denied' using errcode='42501'; end if;
 update palma_private.share_proofs set consumed_at=clock_timestamp() where id=p.id;
 return query select * from public.palma_invite_object(p_workspace,p_resource,p_email,p_action,p_days);
end $$;

-- Explicit privileges for each trusted RPC.
revoke all on function public.palma_active_credentials(uuid,uuid),public.palma_prepare_enrollment(uuid,uuid,uuid,text),
public.palma_take_enrollment(uuid,uuid,uuid),public.palma_finish_enrollment(uuid,uuid,uuid,text,text,bigint),
public.palma_begin_share_challenge(uuid,uuid,uuid,uuid,text,text,integer,text,text[]),public.palma_take_share_challenge(uuid,uuid,uuid),
public.palma_finish_share_challenge(uuid,uuid,uuid,text,bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function public.palma_active_credentials(uuid,uuid),public.palma_prepare_enrollment(uuid,uuid,uuid,text),
public.palma_take_enrollment(uuid,uuid,uuid),public.palma_finish_enrollment(uuid,uuid,uuid,text,text,bigint),
public.palma_begin_share_challenge(uuid,uuid,uuid,uuid,text,text,integer,text,text[]),public.palma_take_share_challenge(uuid,uuid,uuid),
public.palma_finish_share_challenge(uuid,uuid,uuid,text,bigint,bigint) to service_role;
