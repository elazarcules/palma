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

-- Limit to a single eligible job to test lease lifecycle deterministically.
update palma_private.document_jobs set state='failed',finished_at=now() where version_id=(select v::uuid from pf where k='v2');
set local role authenticated;
do $$ begin
 begin
  perform public.palma_claim_processing();
  raise exception 'user claimed processing';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
insert into pf values('claim',public.palma_claim_processing()::text);
do $$ begin
 if public.palma_claim_processing() is not null then raise exception 'duplicate live processing lease'; end if;
 begin
  perform public.palma_finish_processing((select (v::jsonb->>'job_id')::uuid from pf where k='claim'),gen_random_uuid(),'{}',repeat('1',64));
  raise exception 'wrong lease accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Synthetic result only. A real worker must scan and verify actual original bytes.
insert into pf select 'a',jsonb_build_object('schema','palma.extraction.v2','integrity',jsonb_build_object('policy','palma.integrity.v1','source_bytes',100,'digests',jsonb_build_object('sha-256',repeat('a',64),'sha-512',repeat('b',128),'sha3-512',repeat('c',128))),'source_sha256',repeat('a',64),'source_bytes',100,'mime','application/pdf','requires_review',true,'blocks',jsonb_build_array(jsonb_build_object('page',1,'method','pdf_text','text','30 ימים')))::text;
set local role service_role;
do $$ begin
 begin
  perform public.palma_finish_processing((select (v::jsonb->>'job_id')::uuid from pf where k='claim'),(select (v::jsonb->>'lease_token')::uuid from pf where k='claim'),(select v::jsonb from pf where k='a'),'wrong-hash');
  raise exception 'invalid artifact accepted';
 exception when invalid_parameter_value then null; end;
end $$;
reset role;
do $$ begin
 if (select state from public.document_versions where id=(select v::uuid from pf where k='v1'))<>'quarantined' then raise exception 'partial scan commit'; end if;
 if exists(select 1 from public.document_version_digests) or exists(select 1 from palma_private.extractions) then raise exception 'partial artifact commit'; end if;
end $$;
set local role service_role;
select public.palma_fail_processing((select (v::jsonb->>'job_id')::uuid from pf where k='claim'),(select (v::jsonb->>'lease_token')::uuid from pf where k='claim'));
insert into pf values('claim2',public.palma_claim_processing()::text);
do $$ begin
 begin
  perform public.palma_finish_processing((select (v::jsonb->>'job_id')::uuid from pf where k='claim'),(select (v::jsonb->>'lease_token')::uuid from pf where k='claim'),(select v::jsonb from pf where k='a'),repeat('1',64));
  raise exception 'old lease accepted';
 exception when insufficient_privilege then null; end;
end $$;
select public.palma_finish_processing((select (v::jsonb->>'job_id')::uuid from pf where k='claim2'),(select (v::jsonb->>'lease_token')::uuid from pf where k='claim2'),(select v::jsonb from pf where k='a'),repeat('1',64));
reset role;
do $$ begin
 if (select state from public.document_versions where id=(select v::uuid from pf where k='v1'))<>'ready' then raise exception 'source not ready'; end if;
 if (select count(*) from public.document_version_digests where version_id=(select v::uuid from pf where k='v1'))<>3 then raise exception 'digests missing'; end if;
 if (select count(*) from palma_private.extractions)<>1 then raise exception 'extraction missing'; end if;
 if (select count(*) from palma_private.document_jobs where version_id=(select v::uuid from pf where k='v1') and state='completed')<>2 then raise exception 'jobs not completed'; end if;
end $$;
-- Re-enable second synthetic job and exhaust attempts. Source must remain quarantined.
update palma_private.document_jobs set state='queued',finished_at=null where version_id=(select v::uuid from pf where k='v2');
set local role service_role;
do $$ declare c jsonb; begin
 for i in 1..3 loop
  c:=public.palma_claim_processing();
  if c is null then raise exception 'retry unavailable'; end if;
  perform public.palma_fail_processing((c->>'job_id')::uuid,(c->>'lease_token')::uuid);
 end loop;
 if public.palma_claim_processing() is not null then raise exception 'attempt limit bypassed'; end if;
end $$;
reset role;
do $$ begin
 if (select state from public.document_versions where id=(select v::uuid from pf where k='v2'))<>'quarantined' then raise exception 'failed source became ready'; end if;
 if (select state from palma_private.document_jobs where version_id=(select v::uuid from pf where k='v2'))<>'failed' then raise exception 'attempt exhaustion missing'; end if;
end $$;
rollback;
\echo 'Palma processing lease assertions passed'
