-- Synthetic transactional SQL fixtures; cryptography tested separately in durable.test.mjs.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('b1000000-0000-0000-0000-000000000001','invite-owner@example.invalid',now(),'authenticated','authenticated'),
 ('b1000000-0000-0000-0000-000000000002','invite-lawyer@example.invalid',now(),'authenticated','authenticated'),
 ('b1000000-0000-0000-0000-000000000003','invite-other@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at)
 select ('b9000000-0000-0000-0000-00000000000'||n)::uuid,('b1000000-0000-0000-0000-00000000000'||n)::uuid,now(),now() from generate_series(1,3)n;
insert into palma_private.credentials(id,user_id,public_key,counter) values('invite_fixture','b1000000-0000-0000-0000-000000000001',decode('01','hex'),0);
create temp table fx(k text primary key,v text);
grant select,insert on fx to authenticated,service_role;
set local role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"b1000000-0000-0000-0000-000000000001","session_id":"b9000000-0000-0000-0000-000000000001"}',true);
insert into fx values('w',public.palma_create_workspace('Synthetic invite firm','firm')::text);
insert into fx values('m',public.palma_create_matter((select v::uuid from fx where k='w'),'Restricted fixture matter')::text);
do $$ begin
 begin
  perform public.palma_begin_office_invite_challenge(auth.uid(),'b9000000-0000-0000-0000-000000000001',(select v::uuid from fx where k='w'),'invite-lawyer@example.invalid','lawyer',repeat('a',32),array['invite_fixture']);
  raise exception 'User can mint challenge';
 exception when insufficient_privilege then null; end;
 begin
  perform public.palma_invite_member_verified((select v::uuid from fx where k='w'),'invite-lawyer@example.invalid','lawyer',gen_random_uuid());
  raise exception 'Unverified invitation';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
insert into fx values('proof',public.palma_begin_office_invite_challenge('b1000000-0000-0000-0000-000000000001','b9000000-0000-0000-0000-000000000001',(select v::uuid from fx where k='w'),'INVITE-LAWYER@example.invalid','lawyer',repeat('b',32),array['invite_fixture'])::text);
-- Do not output bearer tokens or proof contents to CI.
do $$ begin
 perform public.palma_take_office_invite_challenge('b1000000-0000-0000-0000-000000000001','b9000000-0000-0000-0000-000000000001',(select v::uuid from fx where k='proof'));
 perform public.palma_finish_office_invite_challenge('b1000000-0000-0000-0000-000000000001','b9000000-0000-0000-0000-000000000001',(select v::uuid from fx where k='proof'),'invite_fixture',0,1);
end $$;
reset role;
set local role authenticated;
do $$ begin
 begin
  perform public.palma_invite_member_verified((select v::uuid from fx where k='w'),'invite-lawyer@example.invalid','owner',(select v::uuid from fx where k='proof'));
  raise exception 'Changed role accepted';
 exception when insufficient_privilege then null; end;
 begin
  perform public.palma_invite_member_verified((select v::uuid from fx where k='w'),'invite-other@example.invalid','lawyer',(select v::uuid from fx where k='proof'));
  raise exception 'Changed recipient accepted';
 exception when insufficient_privilege then null; end;
end $$;
with i as materialized (select * from public.palma_invite_member_verified((select v::uuid from fx where k='w'),'invite-lawyer@example.invalid','lawyer',(select v::uuid from fx where k='proof')))
insert into fx select 'id',invitation_id::text from i union all select 'token',invitation_token from i;
do $$ begin
 begin
  perform public.palma_invite_member_verified((select v::uuid from fx where k='w'),'invite-lawyer@example.invalid','lawyer',(select v::uuid from fx where k='proof'));
  raise exception 'Proof replay';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"b1000000-0000-0000-0000-000000000003","session_id":"b9000000-0000-0000-0000-000000000003"}',true);
do $$ begin
 begin
  perform public.palma_accept_office_invite((select v from fx where k='token'));
  raise exception 'Wrong recipient accepted';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"b1000000-0000-0000-0000-000000000002","session_id":"b9000000-0000-0000-0000-000000000002"}',true);
do $$ begin
 if public.palma_accept_office_invite((select v from fx where k='token')) is distinct from (select v::uuid from fx where k='w') then raise exception 'Acceptance failed'; end if;
 if not exists(select 1 from public.memberships where workspace_id=(select v::uuid from fx where k='w') and user_id=auth.uid() and role='lawyer' and active) then raise exception 'Membership not created'; end if;
 if exists(select 1 from public.matters) or exists(select 1 from public.resources) then raise exception 'Invitation granted matter access'; end if;
 begin
  perform public.palma_accept_office_invite((select v from fx where k='token'));
  raise exception 'Invitation replay';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Explicit privileged setup of negative fixtures, never production issuance.
insert into palma_private.office_invitations(id,workspace_id,inviter,recipient_email,requested_role,token_hash,expires_at)
select ('b2000000-0000-0000-0000-00000000000'||n)::uuid,(select v::uuid from fx where k='w'),
 'b1000000-0000-0000-0000-000000000001','invite-other@example.invalid','staff',
 extensions.digest(repeat(n::text,64),'sha256'),case when n=2 then clock_timestamp()-interval '1 second' else clock_timestamp()+interval '1 day' end
from generate_series(1,3)n;
set local role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"b1000000-0000-0000-0000-000000000001","session_id":"b9000000-0000-0000-0000-000000000001"}',true);
do $$ begin
 if not public.palma_revoke_office_invite((select v::uuid from fx where k='w'),'b2000000-0000-0000-0000-000000000001') then raise exception 'Revocation failed'; end if;
 if public.palma_revoke_office_invite((select v::uuid from fx where k='w'),'b2000000-0000-0000-0000-000000000001') then raise exception 'Duplicate revoke'; end if;
end $$;
reset role;
update public.memberships set active=false where workspace_id=(select v::uuid from fx where k='w') and user_id='b1000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"b1000000-0000-0000-0000-000000000003","session_id":"b9000000-0000-0000-0000-000000000003"}',true);
do $$ begin
 for n in 1..3 loop
  begin
   perform public.palma_accept_office_invite(repeat(n::text,64));
   raise exception 'Revoked/expired/inactive inviter accepted';
  exception when insufficient_privilege then null; end;
 end loop;
end $$;
reset role;
update public.memberships set active=true where workspace_id=(select v::uuid from fx where k='w') and user_id='b1000000-0000-0000-0000-000000000001';

set local role authenticated;
do $$ begin
 begin
  perform public.palma_accept_office_invite(repeat('1',64));
  raise exception 'Revoked token accepted';
 exception when insufficient_privilege then null; end;
 begin
  perform public.palma_accept_office_invite(repeat('2',64));
  raise exception 'Expired token accepted';
 exception when insufficient_privilege then null; end;
 begin
  perform 1 from palma_private.office_invitations;
  raise exception 'Invitation secret store directly readable';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
-- With a live inviter and no existing membership, an unconfirmed recipient is denied.
update auth.users set email_confirmed_at=null where id='b1000000-0000-0000-0000-000000000003';
set local role authenticated;
do $$ begin
 begin
  perform public.palma_accept_office_invite(repeat('3',64));
  raise exception 'Unconfirmed recipient accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
update auth.users set email_confirmed_at=now() where id='b1000000-0000-0000-0000-000000000003';
insert into public.memberships(workspace_id,user_id,role,active) values((select v::uuid from fx where k='w'),'b1000000-0000-0000-0000-000000000003','staff',false);
set local role authenticated;
do $$ begin
 begin
  perform public.palma_accept_office_invite(repeat('3',64));
  raise exception 'Disabled membership reactivated';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from palma_private.audit_events where action in ('office.invitation.created','office.invitation.accepted'))<>2 then raise exception 'Audit mismatch'; end if;
 if (select count(*) from palma_private.office_invitations where state='accepted')<>1 then raise exception 'Invitation state mismatch'; end if;
 if (select count(*) from palma_private.audit_events where action='office.invitation.revoked')<>1 then raise exception 'Revoke audit mismatch'; end if;
 if exists(select 1 from public.memberships where user_id='b1000000-0000-0000-0000-000000000003' and active) then raise exception 'Disabled member became active'; end if;
end $$;
rollback;
\echo 'Office invite assertions passed'
