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
insert into pf select 'v1',version_id::text from public.palma_reserve_version((select v::uuid from pf where k='w'),(select v::uuid from pf where k='d1'),'application/pdf',100);
insert into pf select 'v2',version_id::text from public.palma_reserve_version((select v::uuid from pf where k='w'),(select v::uuid from pf where k='d2'),'application/pdf',100);
reset role;
-- Synthetic quarantine; no object bytes.
update public.document_versions set state='quarantined',finalized_at=now() where id in (select v::uuid from pf where k in ('v1','v2'));
insert into palma_private.document_jobs(version_id,kind) select v::uuid,'scan' from pf where k in ('v1','v2');
set local role service_role;
select public.palma_record_scan_v2((select v::uuid from pf where k='v1'),true,repeat('a',64),repeat('b',128),repeat('c',128),100,'application/pdf');
select public.palma_record_scan_v2((select v::uuid from pf where k='v2'),true,repeat('d',64),repeat('e',128),repeat('f',128),100,'application/pdf');
reset role;
insert into pf select 'a1',jsonb_build_object('schema','palma.extraction.v2','integrity',palma_private.pipeline_manifest((select v::uuid from pf where k='v1')),'source_sha256',repeat('a',64),'source_bytes',100,'mime','application/pdf','requires_review',true,'blocks',jsonb_build_array(jsonb_build_object('page',1,'method','pdf_text','text','30 ימים')))::text;
insert into pf select 'a2',jsonb_build_object('schema','palma.extraction.v2','integrity',palma_private.pipeline_manifest((select v::uuid from pf where k='v2')),'source_sha256',repeat('d',64),'source_bytes',100,'mime','application/pdf','requires_review',true,'blocks',jsonb_build_array(jsonb_build_object('page',1,'method','pdf_text','text','14 ימים')))::text;
set local role authenticated;
do $$ begin
 begin
  perform public.palma_publish_extraction((select v::uuid from pf where k='v1'),(select v::jsonb from pf where k='a1'),repeat('1',64));
  raise exception 'user published extraction';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
do $$ begin
 begin
  perform public.palma_publish_extraction((select v::uuid from pf where k='v1'),(select v::jsonb from pf where k='a2'),repeat('1',64));
  raise exception 'wrong manifest accepted';
 exception when invalid_parameter_value then null; end;
 if not public.palma_publish_extraction((select v::uuid from pf where k='v1'),(select v::jsonb from pf where k='a1'),repeat('1',64)) then raise exception 'publish failed'; end if;
 if public.palma_publish_extraction((select v::uuid from pf where k='v1'),(select v::jsonb from pf where k='a1'),repeat('1',64)) then raise exception 'duplicate publish'; end if;
 begin
  perform public.palma_publish_extraction((select v::uuid from pf where k='v1'),(select v::jsonb from pf where k='a1'),repeat('3',64));
  raise exception 'mutable extraction';
 exception when invalid_parameter_value then null; end;
 if not public.palma_publish_extraction((select v::uuid from pf where k='v2'),(select v::jsonb from pf where k='a2'),repeat('2',64)) then raise exception 'second publish failed'; end if;
end $$;
reset role;
set local role authenticated;
insert into pf values('job',public.palma_request_comparison((select v::uuid from pf where k='v1'),(select v::uuid from pf where k='v2'))::text);
do $$ begin
 if public.palma_get_extraction((select v::uuid from pf where k='v1')) is null then raise exception 'extraction not visible'; end if;
 if jsonb_array_length(public.palma_document_evidence((select v::uuid from pf where k='w'),(select v::uuid from pf where k='v1'))->'digests')<>3 then raise exception 'evidence digests missing';end if;
 if not exists(select 1 from jsonb_array_elements(public.palma_document_evidence((select v::uuid from pf where k='w'),(select v::uuid from pf where k='v1'))->'events') e where e->>'kind'='extraction.published' and e->>'artifact_sha256'=repeat('1',64)) then raise exception 'extraction provenance missing';end if;
 if public.palma_request_comparison((select v::uuid from pf where k='v1'),(select v::uuid from pf where k='v2'))::text<>(select v from pf where k='job') then raise exception 'duplicate request'; end if;
 begin
  perform public.palma_claim_comparison();
  raise exception 'user claimed job';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-0000-0000-000000000002","session_id":"90000000-0000-0000-0000-000000000002"}',true);
do $$ begin
 begin
  perform public.palma_get_extraction((select v::uuid from pf where k='v1'));
  raise exception 'outsider extraction leak';
 exception when insufficient_privilege then null; end;
 begin perform public.palma_document_evidence((select v::uuid from pf where k='w'),(select v::uuid from pf where k='v1'));raise exception 'outsider evidence leak';exception when insufficient_privilege then null;end;
 begin
  perform public.palma_get_comparison((select v::uuid from pf where k='job'));
  raise exception 'outsider job leak';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
insert into pf select 'claim',public.palma_claim_comparison()::text;
do $$ begin
 if public.palma_claim_comparison() is not null then raise exception 'duplicate live lease'; end if;
end $$;
reset role;
-- Fixture attestation, NOT actual comparison computation.
insert into pf select 'result',jsonb_build_object('schema','palma.comparison.v1','algorithm','exact-token-sequencematcher-v1','requires_review',true,'source_authenticity_verified',false,'edits','[]'::jsonb,
 'old_source',jsonb_build_object('integrity',(select v::jsonb->'integrity' from pf where k='a1'),'mime','application/pdf','artifact_sha256',repeat('1',64)),
 'new_source',jsonb_build_object('integrity',(select v::jsonb->'integrity' from pf where k='a2'),'mime','application/pdf','artifact_sha256',repeat('2',64)))::text;
set local role service_role;
do $$ begin
 begin
  perform public.palma_finish_comparison((select v::uuid from pf where k='job'),gen_random_uuid(),(select v::jsonb from pf where k='result'));
  raise exception 'wrong lease accepted';
 exception when insufficient_privilege then null; end;
 begin
  perform public.palma_finish_comparison((select v::uuid from pf where k='job'),(select (v::jsonb->>'lease_token')::uuid from pf where k='claim'),'{}');
  raise exception 'wrong result accepted';
 exception when invalid_parameter_value then null; end;
end $$;
reset role;
insert into palma_private.resource_denials values((select v::uuid from pf where k='w'),(select v::uuid from pf where k='d2'),'30000000-0000-0000-0000-000000000001');
set local role service_role;
do $$ begin
 begin
  perform public.palma_finish_comparison((select v::uuid from pf where k='job'),(select (v::jsonb->>'lease_token')::uuid from pf where k='claim'),(select v::jsonb from pf where k='result'));
  raise exception 'finished after source denial';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
delete from palma_private.resource_denials where resource_id=(select v::uuid from pf where k='d2');
set local role service_role;
select public.palma_finish_comparison((select v::uuid from pf where k='job'),(select (v::jsonb->>'lease_token')::uuid from pf where k='claim'),(select v::jsonb from pf where k='result'));
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-0000-0000-000000000001","session_id":"90000000-0000-0000-0000-000000000001"}',true);
do $$ begin
 if public.palma_get_comparison((select v::uuid from pf where k='job'))->>'state' is distinct from 'completed' then raise exception 'completed comparison unavailable'; end if;
end $$;
reset role;
insert into palma_private.resource_denials values((select v::uuid from pf where k='w'),(select v::uuid from pf where k='d2'),'30000000-0000-0000-0000-000000000001');
set local role authenticated;
do $$ begin
 begin
  perform public.palma_get_comparison((select v::uuid from pf where k='job'));
  raise exception 'derived result leaked after source denial';
 exception when insufficient_privilege then null; end;
 begin
  perform public.palma_get_extraction((select v::uuid from pf where k='v2'));
  raise exception 'extraction leaked after source denial';
 exception when insufficient_privilege then null; end;
 if public.palma_get_extraction((select v::uuid from pf where k='v1')) is null then raise exception 'unrelated extraction denied'; end if;
end $$;
reset role;
reset role;
select palma_private.block_identity_session('30000000-0000-0000-0000-000000000001','90000000-0000-0000-0000-000000000001','pipeline-integration');
set local role authenticated;
do $$ begin
 begin
  perform public.palma_get_extraction((select v::uuid from pf where k='v1'));
  raise exception 'blocked session read extracted artifact';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
select palma_private.start_recovery('30000000-0000-0000-0000-000000000001','pipeline-integration');
do $$ begin
 if palma_private.pipeline_can_read('30000000-0000-0000-0000-000000000001',(select v::uuid from pf where k='v1')) then raise exception 'quarantined requester has worker source access'; end if;
end $$;
rollback;
\echo 'Palma derived artifact assertions passed'
