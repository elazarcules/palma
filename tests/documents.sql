-- Synthetic metadata only: no actual files and no scanner. Roll back fixtures.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('20000000-0000-0000-0000-000000000001','docowner@example.invalid',now(),'authenticated','authenticated'),
 ('20000000-0000-0000-0000-000000000002','docguest@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001',now(),now()),
 ('90000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002',now(),now());
-- Test-only trusted verifier stand-in; created and rolled back with synthetic fixtures.
-- Never deploy this function. Real WebAuthn verification is tested separately.
create function public.palma_test_invite(w uuid,r uuid,e text,a text,d integer default 7)
returns table(grant_id uuid,invitation_token text)
language plpgsql security definer set search_path='' as $fixture$
declare s uuid:=gen_random_uuid(); p uuid;
begin
 insert into auth.sessions(id,user_id,created_at,updated_at) values(s,auth.uid(),now(),now());
 perform set_config('request.jwt.claims',jsonb_build_object('sub',auth.uid(),'session_id',s)::text,true);
 p:=public.palma_issue_share_proof(auth.uid(),s,gen_random_uuid(),w,r,e,a,d);
 insert into palma_private.credentials(id,user_id,public_key,counter)
 values('fixture-'||auth.uid()::text,auth.uid(),decode('01','hex'),0) on conflict(id) do nothing;
 update palma_private.share_proofs set credential_id='fixture-'||auth.uid()::text where id=p;
 return query select * from public.palma_invite_object_verified(w,r,e,a,d,p);
end $fixture$;
revoke all on function public.palma_test_invite(uuid,uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.palma_test_invite(uuid,uuid,text,text,integer) to authenticated;
create temp table dfixture(k text primary key,v text not null);
grant select,insert on dfixture to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"20000000-0000-0000-0000-000000000001","session_id":"90000000-0000-0000-0000-000000000001"}',true);
insert into dfixture values('workspace',public.palma_bootstrap_personal()::text);
insert into dfixture values('matter',public.palma_create_matter((select v::uuid from dfixture where k='workspace'),'Synthetic matter')::text);
insert into dfixture values('document',public.palma_create_resource((select v::uuid from dfixture where k='workspace'),(select v::uuid from dfixture where k='matter'),'document','Synthetic PDF')::text);
with v as materialized(select * from public.palma_reserve_version((select v::uuid from dfixture where k='workspace'),(select v::uuid from dfixture where k='document'),'application/pdf',100))
insert into dfixture select 'version',version_id::text from v union all select 'path',object_path from v;
with g as materialized(select * from public.palma_test_invite((select v::uuid from dfixture where k='workspace'),(select v::uuid from dfixture where k='document'),'docguest@example.invalid','read'))
insert into dfixture select 'token',invitation_token from g;
do $$ begin
 if (select count(*) from public.document_versions)<>1 then raise exception 'owner version metadata unavailable'; end if;
 begin
  perform public.palma_finalize_version((select v::uuid from dfixture where k='version'));
  raise exception 'finalized missing upload';
 exception when invalid_parameter_value then null; end;
 begin
  insert into storage.objects(bucket_id,name,metadata) values('palma-documents','unreserved-path','{}');
  raise exception 'unreserved upload allowed';
 exception when insufficient_privilege then null; end;
end $$;
-- Test storage RLS on object metadata, not the actual object service.
insert into storage.objects(bucket_id,name,metadata)
values('palma-documents',(select v from dfixture where k='path'),'{"size":100,"mimetype":"application/pdf"}');
do $$ begin
 if exists(select 1 from storage.objects where bucket_id='palma-documents') then raise exception 'reserved bytes visible'; end if;
 if not public.palma_finalize_version((select v::uuid from dfixture where k='version')) then raise exception 'finalize failed'; end if;
 if public.palma_finalize_version((select v::uuid from dfixture where k='version')) then raise exception 'duplicate finalize'; end if;
 if exists(select 1 from storage.objects where bucket_id='palma-documents') then raise exception 'quarantine bypass'; end if;
 begin
  perform public.palma_record_scan((select v::uuid from dfixture where k='version'),true,repeat('a',64),100,'application/pdf');
  raise exception 'user approved own scan';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"20000000-0000-0000-0000-000000000002","session_id":"90000000-0000-0000-0000-000000000002"}',true);
select public.palma_accept_invite((select v from dfixture where k='token'));
do $$ begin
 if (select count(*) from public.resources)<>1 then raise exception 'guest metadata grant missing'; end if;
 if exists(select 1 from public.document_versions) then raise exception 'guest version metadata leak'; end if;
 if exists(select 1 from public.document_version_digests) then raise exception 'guest digest leak'; end if;
 begin
  perform public.palma_reserve_version((select v::uuid from dfixture where k='workspace'),(select v::uuid from dfixture where k='document'),'application/pdf',100);
  raise exception 'guest reserved version';
 exception when insufficient_privilege then null; end;
end $$;
-- Synthetic privileged attestation ONLY. No scan has occurred.
reset role;
set local role service_role;
-- service_role does not need temp-table grants; pass fixture via session setting.
reset role;
select set_config('palma.test_version',(select v from dfixture where k='version'),true);
set local role service_role;
do $$ begin
 begin
 perform public.palma_record_scan(current_setting('palma.test_version')::uuid,true,repeat('a',64),100,'application/pdf');
 raise exception 'legacy scan RPC callable';
 exception when insufficient_privilege then null; end;
 begin
 perform public.palma_record_scan_v2(current_setting('palma.test_version')::uuid,true,repeat('a',64),null,repeat('c',128),100,'application/pdf');
 raise exception 'missing digest accepted';
 exception when invalid_parameter_value then null; end;
end $$;
select public.palma_record_scan_v2(current_setting('palma.test_version')::uuid,true,repeat('a',64),repeat('b',128),repeat('c',128),100,'application/pdf');
reset role;
do $$ begin
 if (select count(*) from public.document_version_digests where policy_version='palma.integrity.v1')<>3 then raise exception 'incomplete integrity manifest'; end if;
 if (select count(*) from palma_private.document_jobs where kind='scan' and state='completed')<>1 then raise exception 'scan job missing'; end if;
 if (select count(*) from palma_private.document_jobs where kind='extract' and state='queued')<>1 then raise exception 'extract job missing'; end if;
end $$;
set local role authenticated;
do $$ begin
 if exists(select 1 from storage.objects where bucket_id='palma-documents') then raise exception 'guest bytes leak'; end if;
 if exists(select 1 from public.document_version_digests) then raise exception 'guest digest leak after scan'; end if;
end $$;
select set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"20000000-0000-0000-0000-000000000001","session_id":"90000000-0000-0000-0000-000000000001"}',true);
do $$ declare n integer; begin
 if (select count(*) from storage.objects where bucket_id='palma-documents')<>1 then raise exception 'ready object not visible to owner'; end if;
 if (select count(*) from public.document_version_digests)<>3 then raise exception 'owner digests unavailable'; end if;
 update storage.objects set metadata='{}' where bucket_id='palma-documents';
 get diagnostics n=row_count;
 if n<>0 then raise exception 'immutable object overwritten'; end if;
 -- Storage versions may reject direct SQL DELETE before RLS evaluates rows.
 begin
  delete from storage.objects where bucket_id='palma-documents';
  get diagnostics n=row_count;
  if n<>0 then raise exception 'immutable object deleted'; end if;
 exception when others then
  if sqlerrm <> 'Direct deletion from storage tables is not allowed. Use the Storage API instead.' then raise; end if;
 end;
 if (select count(*) from storage.objects where bucket_id='palma-documents')<>1 then raise exception 'object lost after delete attempt'; end if;
end $$;
reset role;
insert into palma_private.resource_denials values((select v::uuid from dfixture where k='workspace'),(select v::uuid from dfixture where k='document'),'20000000-0000-0000-0000-000000000001');
set local role authenticated;
do $$ begin
 if exists(select 1 from storage.objects where bucket_id='palma-documents') or exists(select 1 from public.document_versions) or exists(select 1 from public.document_version_digests) then raise exception 'revoked access to version'; end if;
end $$;
reset role;
rollback;
\echo 'Palma document metadata and storage-policy assertions passed'
