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


insert into pf values('req','31000000-0000-0000-0000-000000000003');
insert into pf values('inbox',public.palma_prepare_inbox((select v::uuid from pf where k='w'),(select v::uuid from pf where k='req'),'Synthetic.pdf','application/pdf',100)::text);
reset role;
insert into storage.objects(bucket_id,name,metadata)
 select 'palma-inbox',object_path,'{"size":100,"mimetype":"application/pdf"}'::jsonb from palma_private.inbox_items;
set local role authenticated;
select public.palma_finish_inbox((select v::uuid from pf where k='w'),(select v::uuid from pf where k='req'));
insert into pf values('filing',public.palma_prepare_inbox_filing((select v::uuid from pf where k='w'),(select v::uuid from pf where k='req'),(select v::uuid from pf where k='d1'))::text);
do $$ begin
 if public.palma_prepare_inbox_filing((select v::uuid from pf where k='w'),(select v::uuid from pf where k='req'),(select v::uuid from pf where k='d1')) is distinct from (select v::jsonb from pf where k='filing') then raise exception 'filing retry mismatch'; end if;
 begin
  perform public.palma_prepare_inbox_filing((select v::uuid from pf where k='w'),(select v::uuid from pf where k='req'),(select v::uuid from pf where k='d2'));
  raise exception 'changed filing target accepted';
 exception when invalid_parameter_value then null; end;
 begin
  perform public.palma_claim_inbox_filing();
  raise exception 'user claimed worker job';
 exception when insufficient_privilege then null; end;
 begin
  perform public.palma_finalize_version((select (v::jsonb->>'version')::uuid from pf where k='filing'));
  raise exception 'client finalized worker version';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into pf select 'target',object_path from public.document_versions where id=(select (v::jsonb->>'version')::uuid from pf where k='filing');
set local role authenticated;
do $$ begin
 if palma_private.can_upload_document((select v from pf where k='target')) then raise exception 'client upload permitted'; end if;
end $$;
reset role;
set local role service_role;
insert into pf values('lease',public.palma_claim_inbox_filing()::text);
do $$ begin
 if public.palma_claim_inbox_filing() is not null then raise exception 'double lease'; end if;
 begin
  perform public.palma_commit_inbox_filing((select (v::jsonb->>'filing')::uuid from pf where k='lease'),gen_random_uuid(),'{}');
  raise exception 'wrong lease accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into storage.objects(bucket_id,name,metadata) values('palma-documents',(select v from pf where k='target'),'{"size":100,"mimetype":"application/pdf"}'::jsonb);
insert into pf values('manifest',jsonb_build_object('policy','palma.integrity.v1','source_bytes',100,'digests',jsonb_build_object('sha-256',repeat('a',64),'sha-512',repeat('b',128),'sha3-512',repeat('c',128)))::text);
set local role service_role;
do $$ begin
 begin
  perform public.palma_commit_inbox_filing((select (v::jsonb->>'filing')::uuid from pf where k='lease'),(select (v::jsonb->>'lease')::uuid from pf where k='lease'),'{}');
  raise exception 'bad manifest accepted';
 exception when invalid_parameter_value then null; end;
end $$;
reset role;
insert into palma_private.resource_denials(workspace_id,resource_id,user_id) values((select v::uuid from pf where k='w'),(select v::uuid from pf where k='d1'),'30000000-0000-0000-0000-000000000001');
set local role service_role;
do $$ begin
 begin
  perform public.palma_commit_inbox_filing((select (v::jsonb->>'filing')::uuid from pf where k='lease'),(select (v::jsonb->>'lease')::uuid from pf where k='lease'),(select v::jsonb from pf where k='manifest'));
  raise exception 'revoked authority committed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if exists(select 1 from palma_private.document_jobs) then raise exception 'failed filing queued scan'; end if;
 if (select state from public.document_versions where id=(select (v::jsonb->>'version')::uuid from pf where k='filing'))<>'reserved' then raise exception 'failed filing changed state'; end if;
end $$;
delete from palma_private.resource_denials where workspace_id=(select v::uuid from pf where k='w');
set local role service_role;
select public.palma_commit_inbox_filing((select (v::jsonb->>'filing')::uuid from pf where k='lease'),(select (v::jsonb->>'lease')::uuid from pf where k='lease'),(select v::jsonb from pf where k='manifest'));
reset role;
do $$ begin
 if (select count(*) from palma_private.inbox_filings where state='committed')<>1 then raise exception 'filing not committed'; end if;
 if (select count(*) from palma_private.document_jobs where kind='scan' and state='queued')<>1 then raise exception 'scan not queued exactly once'; end if;
 if (select count(*) from public.document_versions where state='quarantined')<>1 then raise exception 'target not quarantined'; end if;
 if exists(select 1 from public.document_versions where state='ready') then raise exception 'copy marked clean'; end if;
end $$;
set local role authenticated;
do $$ begin
 if (public.palma_get_inbox_filing((select v::uuid from pf where k='w'),(select v::uuid from pf where k='req'))->>'state')<>'received_processing' then raise exception 'receipt wrong'; end if;
end $$;
reset role;
rollback;
\echo 'Inbox filing SQL assertions passed'
