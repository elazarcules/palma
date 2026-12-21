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
insert into pf values('export',public.palma_preview_original_export((select v::uuid from pf where k='w'),(select v::uuid from pf where k='v1'))::text);
do $$ declare p jsonb; begin
 p:=public.palma_authorize_original_export((select v::uuid from pf where k='w'),(select v::uuid from pf where k='v1'),(select v::jsonb->'integrity' from pf where k='export'));
 if p is distinct from (select v::jsonb from pf where k='export') then raise exception 'preview mismatch'; end if;
 begin
  perform public.palma_authorize_original_export((select v::uuid from pf where k='w'),(select v::uuid from pf where k='v1'),'{}');
  raise exception 'wrong manifest authorized';
 exception when invalid_parameter_value then null; end;
end $$;
reset role;
update public.matter_participants set can_share=false where workspace_id=(select v::uuid from pf where k='w');
set local role authenticated;
do $$ begin
 if not exists(select 1 from public.document_versions where id=(select v::uuid from pf where k='v1')) then raise exception 'read permission unexpectedly lost'; end if;
 begin
  perform public.palma_preview_original_export((select v::uuid from pf where k='w'),(select v::uuid from pf where k='v1'));
  raise exception 'read-only export preview accepted';
 exception when insufficient_privilege then null; end;
 begin
  perform public.palma_authorize_original_export((select v::uuid from pf where k='w'),(select v::uuid from pf where k='v1'),(select v::jsonb->'integrity' from pf where k='export'));
  raise exception 'revoked share authority accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from palma_private.audit_events where action='document.original_export.authorized')<>1 then raise exception 'incorrect export audit'; end if;
end $$;
rollback;
\echo 'Original export SQL assertions passed'
