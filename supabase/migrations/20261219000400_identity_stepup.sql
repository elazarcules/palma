-- First enforced step-up: existing metadata-only object invitation.
-- Trusted verifier is not deployed by this migration. Users cannot mint proofs.
create table palma_private.share_proofs (
 id uuid primary key default gen_random_uuid(),
 challenge_id uuid not null unique,
 actor uuid not null references auth.users(id),
 session_id uuid not null,
 workspace_id uuid not null,
 resource_id uuid not null,
 recipient_email text not null,
 action text not null check(action in ('read','complete')),
 duration_days integer not null check(duration_days between 1 and 30),
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null,
 consumed_at timestamptz,
 foreign key(workspace_id,resource_id) references public.resources(workspace_id,id)
);
alter table palma_private.share_proofs enable row level security;
revoke all on palma_private.share_proofs from public,anon,authenticated,service_role;

-- Called only by a trusted verifier AFTER checking a real assertion, live session,
-- action parameters and single-use challenge. A service role is privileged;
-- never expose it or accept a client assertion of verification.
create function public.palma_issue_share_proof(
 p_actor uuid,p_session uuid,p_challenge uuid,p_workspace uuid,p_resource uuid,
 p_email text,p_action text,p_days integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare proof uuid;
begin
 if not exists(select 1 from auth.sessions s join auth.users u on u.id=s.user_id
 where s.id=p_session and s.user_id=p_actor and u.email_confirmed_at is not null
 and (s.not_after is null or s.not_after>clock_timestamp()))
 then raise exception 'Session unavailable' using errcode='42501'; end if;
 if p_challenge is null or p_email is null or length(btrim(p_email))>254
 or btrim(p_email) !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
 or p_action is null or p_action not in ('read','complete')
 or p_days is null or p_days not between 1 and 30
 then raise exception 'Invalid proof binding' using errcode='22023'; end if;
 insert into palma_private.share_proofs(challenge_id,actor,session_id,workspace_id,resource_id,recipient_email,action,duration_days,expires_at)
 values(p_challenge,p_actor,p_session,p_workspace,p_resource,lower(btrim(p_email)),p_action,p_days,clock_timestamp()+interval '120 seconds')
 returning id into proof;
 return proof;
end $$;

-- JWT actor/session, exact action binding, expiry, RLS-equivalent permission recheck.
-- A successful mutation and proof consumption commit together.
create function public.palma_invite_object_verified(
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
 if not palma_private.can_share(p_workspace,p_resource)
 then raise exception 'Access denied' using errcode='42501'; end if;
 update palma_private.share_proofs set consumed_at=clock_timestamp() where id=p.id;
 return query select * from public.palma_invite_object(p_workspace,p_resource,p_email,p_action,p_days);
end $$;
-- No fallback to the old public RPC. The migration owner can still invoke it internally.
revoke all on function public.palma_invite_object(uuid,uuid,text,text,integer)
from public,anon,authenticated,service_role;
revoke all on function public.palma_issue_share_proof(uuid,uuid,uuid,uuid,uuid,text,text,integer)
from public,anon,authenticated;
grant execute on function public.palma_issue_share_proof(uuid,uuid,uuid,uuid,uuid,text,text,integer) to service_role;
revoke all on function public.palma_invite_object_verified(uuid,uuid,text,text,integer,uuid)
from public,anon,authenticated,service_role;
grant execute on function public.palma_invite_object_verified(uuid,uuid,text,text,integer,uuid) to authenticated;
