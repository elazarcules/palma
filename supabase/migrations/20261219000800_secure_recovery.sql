-- 3.2b.5: account-level recovery quarantine and session enforcement.
-- Operator-only reference controls, not a customer self-service recovery flow.
create table palma_private.blocked_sessions (
 session_id uuid primary key,
 actor uuid not null references auth.users(id),
 blocked_at timestamptz not null default clock_timestamp(),
 incident_ref text not null check(length(incident_ref) between 1 and 200)
);
create table palma_private.recovery_state (
 actor uuid primary key references auth.users(id),
 incident_id uuid not null unique,
 state text not null check(state in ('locked','reviewed','restored')),
 locked_at timestamptz not null,
 review_after timestamptz not null,
 first_review_ref text not null check(length(first_review_ref) between 1 and 200),
 second_review_ref text,
 recovery_session uuid,
 approval_id uuid references palma_private.enrollment_approvals(id),
 restored_at timestamptz
);
create table palma_private.recovery_events (
 id bigint generated always as identity primary key,
 actor uuid not null references auth.users(id),
 incident_id uuid,
 event text not null,
 review_ref text not null,
 created_at timestamptz not null default clock_timestamp()
);
alter table palma_private.enrollment_approvals add column completed_credential text references palma_private.credentials(id);
do $$
declare t text;
begin
 foreach t in array array['blocked_sessions','recovery_state','recovery_events'] loop
 execute format('alter table palma_private.%I enable row level security',t);
 execute format('revoke all on palma_private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;

create function palma_private.base_live_session(a uuid,s uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.sessions x join auth.users u on u.id=x.user_id
 where x.id=s and x.user_id=a and u.email_confirmed_at is not null
 and (x.not_after is null or x.not_after>statement_timestamp()))
 and not exists(select 1 from palma_private.blocked_sessions b where b.session_id=s)
$$;
create or replace function palma_private.live_identity_session(a uuid,s uuid) returns boolean
language sql volatile security definer set search_path='' as $$
 select palma_private.base_live_session(a,s)
 and not exists(select 1 from palma_private.recovery_state r where r.actor=a
 and (r.state<>'restored' or r.recovery_session is distinct from s))
$$;
-- All existing application RLS and RPCs use actor(). Reject stale JWTs even
-- when cryptographically valid, including tokens without a real session claim.
create or replace function palma_private.actor() returns uuid
language sql stable security definer set search_path='' as $$
 select x.user_id from auth.sessions x
 where x.user_id=auth.uid() and x.id::text=auth.jwt()->>'session_id'
 and palma_private.live_identity_session(x.user_id,x.id)
$$;

-- Narrow exception: a reviewed recovery session can enroll, not read cases.
create function palma_private.enrollment_session(a uuid,s uuid) returns boolean
language sql volatile security definer set search_path='' as $$
 select palma_private.live_identity_session(a,s)
 or (palma_private.base_live_session(a,s) and exists(
 select 1 from palma_private.recovery_state r where r.actor=a and r.state='reviewed'
 and r.recovery_session=s and exists(select 1 from palma_private.enrollment_approvals e
 where e.id=r.approval_id and e.expires_at>clock_timestamp() and e.completed_at is null)))
$$;
create or replace function public.palma_active_credentials(p_actor uuid,p_session uuid)
returns table(id text,public_key_hex text,counter bigint)
language plpgsql security definer set search_path='' as $$
begin
 if not palma_private.enrollment_session(p_actor,p_session) then raise exception 'Session unavailable' using errcode='42501'; end if;
 return query select c.id,encode(c.public_key,'hex'),c.counter from palma_private.credentials c
 where c.user_id=p_actor and c.revoked_at is null order by c.created_at,c.id limit 65;
end $$;
create or replace function public.palma_prepare_enrollment(p_actor uuid,p_session uuid,p_approval uuid,p_challenge text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not palma_private.enrollment_session(p_actor,p_session) then raise exception 'Session unavailable' using errcode='42501'; end if;
 if p_challenge is null then raise exception 'Missing challenge' using errcode='22023'; end if;
 update palma_private.enrollment_approvals a set challenge=p_challenge
 where a.id=p_approval and a.actor=p_actor and a.session_id=p_session and a.expires_at>clock_timestamp() and a.challenge is null;
 if not found then raise exception 'Enrollment unavailable' using errcode='42501'; end if;
end $$;
create or replace function public.palma_take_enrollment(p_actor uuid,p_session uuid,p_approval uuid)
returns text language plpgsql security definer set search_path='' as $$
declare result text;
begin
 if not palma_private.enrollment_session(p_actor,p_session) then raise exception 'Session unavailable' using errcode='42501'; end if;
 update palma_private.enrollment_approvals a set taken_at=clock_timestamp()
 where a.id=p_approval and a.actor=p_actor and a.session_id=p_session and a.expires_at>clock_timestamp()
 and a.challenge is not null and a.taken_at is null and a.completed_at is null returning a.challenge into result;
 if not found then raise exception 'Enrollment unavailable' using errcode='42501'; end if;
 return result;
end $$;
create or replace function public.palma_finish_enrollment(p_actor uuid,p_session uuid,p_approval uuid,p_credential text,p_key_hex text,p_counter bigint)
returns text language plpgsql security definer set search_path='' as $$
declare a palma_private.enrollment_approvals%rowtype;
begin
 select * into a from palma_private.enrollment_approvals where id=p_approval for update;
 if not found or a.actor is distinct from p_actor or a.session_id is distinct from p_session
 or a.expires_at<=clock_timestamp() or a.taken_at is null or a.completed_at is not null
 or not palma_private.enrollment_session(p_actor,p_session)
 then raise exception 'Enrollment unavailable' using errcode='42501'; end if;
 if p_key_hex is null or length(p_key_hex) not between 2 and 8192 or p_key_hex !~ '^[0-9a-f]+$' or length(p_key_hex)%2<>0
 then raise exception 'Invalid key' using errcode='22023'; end if;
 -- Serialize per identity to enforce a bounded active authenticator list.
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,1));
 if (select count(*) from palma_private.credentials where user_id=p_actor and revoked_at is null)>=64 then raise exception 'Credential capacity' using errcode='22023'; end if;
 insert into palma_private.credentials(id,user_id,public_key,counter) values(p_credential,p_actor,decode(p_key_hex,'hex'),p_counter);
 update palma_private.enrollment_approvals set completed_at=clock_timestamp(),completed_credential=p_credential where id=a.id;
 insert into palma_private.identity_events(actor,event,credential_id) values(p_actor,'credential.enrolled',p_credential);
 return p_credential;
end $$;

-- Block one known session. Does not infer a physical device from a passkey.
-- Operator must also revoke the compromised credential separately if known.
create function palma_private.block_identity_session(p_actor uuid,p_session uuid,p_ref text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from auth.sessions where id=p_session and user_id=p_actor)
 then raise exception 'Session unavailable' using errcode='42501'; end if;
 insert into palma_private.blocked_sessions(session_id,actor,incident_ref) values(p_session,p_actor,p_ref) on conflict do nothing;
 if not found then return false; end if;
 insert into palma_private.recovery_events(actor,event,review_ref) values(p_actor,'session.blocked',p_ref);
 return true;
end $$;

-- Full account compromise response, operator only. Explicitly revokes all
-- current credentials and outgoing grants (not documents). No automatic restore.
create function palma_private.start_recovery(p_actor uuid,p_review_ref text)
returns uuid language plpgsql security definer set search_path='' as $$
declare incident uuid:=gen_random_uuid(); t timestamptz:=clock_timestamp();
begin
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,2));
 if exists(select 1 from palma_private.recovery_state where actor=p_actor and state<>'restored')
 then raise exception 'Recovery already active' using errcode='22023'; end if;
 insert into palma_private.recovery_state(actor,incident_id,state,locked_at,review_after,first_review_ref)
 values(p_actor,incident,'locked',t,t+interval '24 hours',p_review_ref)
 on conflict(actor) do update set incident_id=excluded.incident_id,state='locked',locked_at=excluded.locked_at,
 review_after=excluded.review_after,first_review_ref=excluded.first_review_ref,second_review_ref=null,recovery_session=null,approval_id=null,restored_at=null;
 update palma_private.credentials set revoked_at=t where user_id=p_actor and revoked_at is null;
 update palma_private.enrollment_approvals set expires_at=least(expires_at,t) where actor=p_actor and completed_at is null;
 update palma_private.object_grants set state='revoked' where grantor=p_actor and state in ('pending','active');
 insert into palma_private.recovery_events(actor,incident_id,event,review_ref) values(p_actor,incident,'account.locked',p_review_ref);
 return incident;
end $$;

-- Human identity verification is OUTSIDE the database. Two distinct review
-- references are required, but do not prove two different human operators.
create function palma_private.review_recovery(p_actor uuid,p_incident uuid,p_session uuid,p_review_ref text)
returns uuid language plpgsql security definer set search_path='' as $$
declare r palma_private.recovery_state%rowtype; approval uuid;
begin
 select * into r from palma_private.recovery_state where actor=p_actor for update;
 if not found or r.incident_id is distinct from p_incident or r.state<>'locked'
 or r.review_after>clock_timestamp() or p_review_ref is null or length(p_review_ref) not between 1 and 200
 or r.first_review_ref=p_review_ref or not palma_private.base_live_session(p_actor,p_session)
 or not exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=p_actor and s.created_at>r.locked_at)
 then raise exception 'Recovery review unavailable' using errcode='42501'; end if;
 insert into palma_private.enrollment_approvals(actor,session_id,review_reference,expires_at)
 values(p_actor,p_session,p_review_ref,clock_timestamp()+interval '5 minutes') returning id into approval;
 update palma_private.recovery_state set state='reviewed',second_review_ref=p_review_ref,recovery_session=p_session,approval_id=approval where actor=p_actor;
 insert into palma_private.recovery_events(actor,incident_id,event,review_ref) values(p_actor,p_incident,'account.reviewed',p_review_ref);
 return approval;
end $$;

-- If the short enrollment window failed, return to lockdown, require a
-- new review, and revoke any credential enrolled in the abandoned attempt.
create function palma_private.reset_recovery_review(p_actor uuid,p_incident uuid,p_ref text)
returns void language plpgsql security definer set search_path='' as $$
declare r palma_private.recovery_state%rowtype;
begin
 select * into r from palma_private.recovery_state where actor=p_actor for update;
 if not found or r.incident_id is distinct from p_incident or r.state<>'reviewed'
 then raise exception 'Recovery unavailable' using errcode='42501'; end if;
 update palma_private.enrollment_approvals set expires_at=least(expires_at,clock_timestamp()) where id=r.approval_id;
 update palma_private.credentials set revoked_at=clock_timestamp() where user_id=p_actor and revoked_at is null;
 update palma_private.recovery_state set state='locked',second_review_ref=null,recovery_session=null,approval_id=null where actor=p_actor;
 insert into palma_private.recovery_events(actor,incident_id,event,review_ref) values(p_actor,p_incident,'review.reset',p_ref);
end $$;

create function palma_private.restore_recovery(p_actor uuid,p_incident uuid,p_ref text)
returns void language plpgsql security definer set search_path='' as $$
declare r palma_private.recovery_state%rowtype;
begin
 select * into r from palma_private.recovery_state where actor=p_actor for update;
 if not found or r.incident_id is distinct from p_incident or r.state<>'reviewed'
 or not palma_private.base_live_session(p_actor,r.recovery_session)
 or not exists(select 1 from palma_private.enrollment_approvals a join palma_private.credentials c on c.id=a.completed_credential
 where a.id=r.approval_id and a.actor=p_actor and a.session_id=r.recovery_session and a.completed_at is not null
 and a.completed_at<=a.expires_at and c.user_id=p_actor and c.revoked_at is null and c.created_at>=r.locked_at)
 then raise exception 'Recovery incomplete' using errcode='42501'; end if;
 update palma_private.recovery_state set state='restored',restored_at=clock_timestamp() where actor=p_actor;
 insert into palma_private.recovery_events(actor,incident_id,event,review_ref) values(p_actor,p_incident,'account.restored',p_ref);
end $$;

revoke all on function palma_private.base_live_session(uuid,uuid),palma_private.enrollment_session(uuid,uuid),
 palma_private.block_identity_session(uuid,uuid,text),palma_private.start_recovery(uuid,text),
 palma_private.review_recovery(uuid,uuid,uuid,text),palma_private.reset_recovery_review(uuid,uuid,text),
 palma_private.restore_recovery(uuid,uuid,text) from public,anon,authenticated,service_role;

-- Cross-feature integration: background comparisons may not read source data for quarantined accounts.
create or replace function palma_private.pipeline_can_read(p_user uuid,p_version uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(
 select 1 from public.document_versions v
 join public.resources r on r.workspace_id=v.workspace_id and r.id=v.document_id
 join public.memberships m on m.workspace_id=r.workspace_id and m.user_id=p_user
 join public.matter_participants p on p.workspace_id=r.workspace_id and p.matter_id=r.matter_id and p.user_id=p_user
 join auth.users u on u.id=p_user
 where v.id=p_version and v.state='ready' and r.kind='document'
 and m.active and u.email_confirmed_at is not null
 and not exists(select 1 from palma_private.recovery_state q where q.actor=p_user and q.state<>'restored')
 and not exists(select 1 from palma_private.matter_denials d where d.workspace_id=r.workspace_id and d.matter_id=r.matter_id and d.user_id=p_user)
 and not exists(select 1 from palma_private.resource_denials d where d.workspace_id=r.workspace_id and d.resource_id=r.id and d.user_id=p_user)
 )
$$;
