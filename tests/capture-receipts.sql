-- Synthetic provenance fixture; does not attest real original bytes or scan.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('30000000-0000-0000-0000-000000000001','pipeline-owner@example.invalid',now(),'authenticated','authenticated'),
 ('30000000-0000-0000-0000-000000000002','pipeline-outsider@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',now(),now()),
 ('90000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000002',now(),now());
create temp table pf(k text primary key,v text not null);
grant select,insert on pf to authenticated,service_role;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-0000-0000-000000000001","session_id":"90000000-0000-0000-0000-000000000001"}',true);
insert into pf values('w',public.palma_bootstrap_personal()::text);
insert into pf values('m',public.palma_create_matter((select v::uuid from pf where k='w'),'Synthetic matter')::text);
insert into pf values('d1',public.palma_create_resource((select v::uuid from pf where k='w'),(select v::uuid from pf where k='m'),'document','Old synthetic document')::text);
insert into pf values('d2',public.palma_create_resource((select v::uuid from pf where k='w'),(select v::uuid from pf where k='m'),'document','New synthetic document')::text);

insert into pf values('request','31000000-0000-0000-0000-000000000001');
insert into pf values('capture',public.palma_prepare_capture((select v::uuid from pf where k='w'),(select v::uuid from pf where k='d1'),(select v::uuid from pf where k='request'),'application/pdf',100)::text);
do $$ declare r jsonb; begin
 r:=public.palma_prepare_capture((select v::uuid from pf where k='w'),(select v::uuid from pf where k='d1'),(select v::uuid from pf where k='request'),'application/pdf',100);
 if r is distinct from (select v::jsonb from pf where k='capture') or r->>'state'<>'awaiting_upload' then raise exception 'capture replay mismatch'; end if;
 begin
  perform public.palma_prepare_capture((select v::uuid from pf where k='w'),(select v::uuid from pf where k='d2'),(select v::uuid from pf where k='request'),'application/pdf',100);
  raise exception 'changed target accepted';
 exception when invalid_parameter_value then null; end;
 begin
  perform public.palma_finish_capture((select v::uuid from pf where k='w'),(select v::uuid from pf where k='request'));
  raise exception 'missing bytes finalized';
 exception when invalid_parameter_value then null; end;
 if (select count(*) from public.palma_list_captures((select v::uuid from pf where k='w')))<>1 then raise exception 'receipt list mismatch'; end if;
end $$;
reset role;
do $$ begin
 if (select count(*) from palma_private.capture_receipts)<>1 then raise exception 'duplicate receipt'; end if;
 if (select count(*) from public.document_versions)<>1 then raise exception 'duplicate reservation'; end if;
end $$;
-- Expiry does not allocate a replacement.
update public.document_versions set upload_expires_at=now()-interval '1 second'
 where id=(select (v::jsonb->>'version')::uuid from pf where k='capture');
set local role authenticated;
do $$ declare r jsonb; begin
 r:=public.palma_finish_capture((select v::uuid from pf where k='w'),(select v::uuid from pf where k='request'));
 if r->>'state'<>'expired' then raise exception 'expired receipt wrong'; end if;
 if public.palma_prepare_capture((select v::uuid from pf where k='w'),(select v::uuid from pf where k='d1'),(select v::uuid from pf where k='request'),'application/pdf',100) is distinct from r then raise exception 'expired replay created new operation'; end if;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-0000-0000-000000000002","session_id":"90000000-0000-0000-0000-000000000002"}',true);
do $$ begin
 begin
  perform public.palma_get_capture((select v::uuid from pf where k='w'),(select v::uuid from pf where k='request'));
  raise exception 'outsider read receipt';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Even the original actor cannot recover a receipt after a resource denial.
insert into palma_private.resource_denials(workspace_id,resource_id,user_id)
 values((select v::uuid from pf where k='w'),(select v::uuid from pf where k='d1'),'30000000-0000-0000-0000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-0000-0000-000000000001","session_id":"90000000-0000-0000-0000-000000000001"}',true);
do $$ begin
 begin
  perform public.palma_get_capture((select v::uuid from pf where k='w'),(select v::uuid from pf where k='request'));
  raise exception 'denied receipt exposed';
 exception when insufficient_privilege then null; end;
 if exists(select 1 from public.palma_list_captures((select v::uuid from pf where k='w'))) then raise exception 'denied receipt listed'; end if;
end $$;
reset role;
rollback;
\echo 'Capture receipt SQL assertions passed'
