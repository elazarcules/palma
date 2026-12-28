-- Synthetic metadata only, no PDF bytes or actual signing.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('c1000000-0000-0000-0000-000000000001','sign-owner@example.invalid',now(),'authenticated','authenticated'),
 ('c1000000-0000-0000-0000-000000000002','sign-other@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('c9000000-0000-0000-0000-000000000001','c1000000-0000-0000-0000-000000000001',now(),now()),
 ('c9000000-0000-0000-0000-000000000002','c1000000-0000-0000-0000-000000000002',now(),now());
create temp table sf(k text primary key,v text not null);
grant select,insert on sf to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"c1000000-0000-0000-0000-000000000001","session_id":"c9000000-0000-0000-0000-000000000001"}',true);
insert into sf values('w',public.palma_create_workspace('Synthetic signature firm','firm')::text);
insert into sf values('m',public.palma_create_matter((select v::uuid from sf where k='w'),'Synthetic sign matter')::text);
insert into sf values('doc',public.palma_create_resource((select v::uuid from sf where k='w'),(select v::uuid from sf where k='m'),'document','Synthetic PDF')::text);
with a as materialized(select * from public.palma_reserve_version((select v::uuid from sf where k='w'),(select v::uuid from sf where k='doc'),'application/pdf',100))
insert into sf select 'version',version_id::text from a;
insert into sf values('op',gen_random_uuid()::text),('op2',gen_random_uuid()::text),
('layout','{"recipients":[{"id":"c2000000-0000-0000-0000-000000000001","principalId":"c1000000-0000-0000-0000-000000000001","stage":1,"profile":"electronic_intent"}],"fields":[{"id":"c3000000-0000-0000-0000-000000000001","recipientId":"c2000000-0000-0000-0000-000000000001","page":1,"x":10000,"y":10000,"width":200000,"height":100000,"type":"signature","required":true}]}');
do $test$ begin
 begin
  perform public.palma_sign_draft_save((select v::uuid from sf where k='w'),(select v::uuid from sf where k='m'),(select v::uuid from sf where k='version'),null,(select v::uuid from sf where k='op'),0,(select v::jsonb from sf where k='layout'));
  raise exception 'Unready source accepted';
 exception when insufficient_privilege then null;end;
end $test$;
reset role;
-- Privileged synthetic ready-version fixture, not a scanner result.
update public.document_versions set state='ready',sha256=repeat('a',64),finalized_at=now() where id=(select v::uuid from sf where k='version');
set local role authenticated;
insert into sf select 'result',public.palma_sign_draft_save((select v::uuid from sf where k='w'),(select v::uuid from sf where k='m'),(select v::uuid from sf where k='version'),null,(select v::uuid from sf where k='op'),0,(select v::jsonb from sf where k='layout'))::text;
insert into sf select 'draft',v::jsonb->>'draft' from sf where k='result';
do $test$ declare w uuid:=(select v::uuid from sf where k='w');m uuid:=(select v::uuid from sf where k='m');s uuid:=(select v::uuid from sf where k='version');a uuid:=(select v::uuid from sf where k='draft');p jsonb:=(select v::jsonb from sf where k='layout');r jsonb; begin
 r:=public.palma_sign_draft_save(w,m,s,null,(select v::uuid from sf where k='op'),0,p);
 if r->>'replayed' is distinct from 'true' or r->>'draft' is distinct from a::text or r->>'signable' is distinct from 'false' then raise exception 'Replay failed';end if;
 r:=public.palma_sign_draft_save(w,m,s,a,(select v::uuid from sf where k='op2'),1,jsonb_set(p,'{fields,0,x}','20000'));
 if r->>'revision' is distinct from '2' then raise exception 'Revision save failed';end if;
 if public.palma_sign_draft_read(w,m,a,1)#>>'{payload,layout,fields,0,x}' is distinct from '10000' then raise exception 'Historic layout changed';end if;
 if public.palma_sign_draft_read(w,m,a,null)#>>'{payload,documentSha256}' is distinct from repeat('a',64) then raise exception 'Source digest not pinned';end if;
 if public.palma_sign_draft_save(w,m,s,a,gen_random_uuid(),1,p)->>'status' is distinct from 'conflict' then raise exception 'Stale revision accepted';end if;
 begin
  perform public.palma_sign_draft_save(w,m,s,null,(select v::uuid from sf where k='op'),0,jsonb_set(p,'{fields,0,x}','20000'));
  raise exception 'Operation substitution accepted';
 exception when invalid_parameter_value then null;end;
 begin
  perform public.palma_sign_draft_save(w,m,s,a,gen_random_uuid(),2,jsonb_set(p,'{fields,0,x}','999999'));
  raise exception 'Invalid geometry accepted';
 exception when invalid_parameter_value then null;end;
 begin
  perform public.palma_sign_draft_save(w,m,s,a,gen_random_uuid(),2,jsonb_set(p,'{recipients,0,principalId}','"c1000000-0000-0000-0000-000000000002"'));
  raise exception 'Unauthorized signer accepted';
 exception when insufficient_privilege then null;end;
 begin
  perform 1 from palma_private.sign_draft_versions;
  raise exception 'Direct draft access';
 exception when insufficient_privilege then null;end;
 begin
  perform public.palma_sign_draft_read(gen_random_uuid(),m,a,null);
  raise exception 'Wrong workspace read';
 exception when insufficient_privilege then null;end;
end $test$;
reset role;
-- Even an office administrator without matter access cannot read the draft.
insert into public.memberships(workspace_id,user_id,role) values((select v::uuid from sf where k='w'),'c1000000-0000-0000-0000-000000000002','admin');
set local role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"c1000000-0000-0000-0000-000000000002","session_id":"c9000000-0000-0000-0000-000000000002"}',true);
do $test$ begin
 begin
  perform public.palma_sign_draft_read((select v::uuid from sf where k='w'),(select v::uuid from sf where k='m'),(select v::uuid from sf where k='draft'),null);
  raise exception 'Admin read unauthorized draft';
 exception when insufficient_privilege then null;end;
end $test$;
reset role;
insert into palma_private.resource_denials values((select v::uuid from sf where k='w'),(select v::uuid from sf where k='doc'),'c1000000-0000-0000-0000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"c1000000-0000-0000-0000-000000000001","session_id":"c9000000-0000-0000-0000-000000000001"}',true);
do $test$ begin
 begin
  perform public.palma_sign_draft_read((select v::uuid from sf where k='w'),(select v::uuid from sf where k='m'),(select v::uuid from sf where k='draft'),null);
  raise exception 'Revoked source read';
 exception when insufficient_privilege then null;end;
 begin
  perform public.palma_sign_draft_save((select v::uuid from sf where k='w'),(select v::uuid from sf where k='m'),(select v::uuid from sf where k='version'),null,(select v::uuid from sf where k='op'),0,(select v::jsonb from sf where k='layout'));
  raise exception 'Revoked replay accepted';
 exception when insufficient_privilege then null;end;
end $test$;
reset role;
do $test$ begin
 if (select count(*) from palma_private.sign_draft_versions)<>2 then raise exception 'Unexpected revision count';end if;
 if (select count(*) from palma_private.audit_events where action='sign.draft.saved')<>2 then raise exception 'Audit mismatch';end if;
 begin
  update palma_private.sign_draft_versions set payload_text='{}';
  raise exception 'Mutable revision';
 exception when object_not_in_prerequisite_state then null;end;
end $test$;
rollback;
\echo 'Palma signing draft assertions passed'
