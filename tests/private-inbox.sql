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


insert into pf values('firm',public.palma_create_workspace('Synthetic firm','firm')::text);
insert into pf values('request','31000000-0000-0000-0000-000000000002');
insert into pf values('inbox',public.palma_prepare_inbox((select v::uuid from pf where k='firm'),(select v::uuid from pf where k='request'),'Fixture.pdf','application/pdf',100)::text);
do $$ declare r jsonb; begin
 r:=public.palma_prepare_inbox((select v::uuid from pf where k='firm'),(select v::uuid from pf where k='request'),'Fixture.pdf','application/pdf',100);
 if r is distinct from (select v::jsonb from pf where k='inbox') then raise exception 'inbox replay mismatch'; end if;
 begin
  perform public.palma_prepare_inbox((select v::uuid from pf where k='firm'),(select v::uuid from pf where k='request'),'Changed.pdf','application/pdf',100);
  raise exception 'changed payload accepted';
 exception when invalid_parameter_value then null; end;
 begin
  perform public.palma_finish_inbox((select v::uuid from pf where k='firm'),(select v::uuid from pf where k='request'));
  raise exception 'missing bytes finalized';
 exception when invalid_parameter_value then null; end;
 if has_table_privilege(current_user,'palma_private.inbox_items','SELECT') then raise exception 'direct metadata access'; end if;
end $$;
reset role;
insert into pf select 'path',object_path from palma_private.inbox_items;
insert into public.memberships(workspace_id,user_id,role)
 values((select v::uuid from pf where k='firm'),'30000000-0000-0000-0000-000000000002','admin');
do $$ begin
 if (select count(*) from palma_private.inbox_items)<>1 then raise exception 'duplicate inbox'; end if;
 if exists(select 1 from public.document_versions) then raise exception 'inbox exposed as version'; end if;
end $$;
set local role authenticated;
do $$ begin
 if not palma_private.can_upload_inbox((select v from pf where k='path')) then raise exception 'owner upload denied'; end if;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-0000-0000-000000000002","session_id":"90000000-0000-0000-0000-000000000002"}',true);
do $$ begin
 if exists(select 1 from public.palma_list_inbox((select v::uuid from pf where k='firm'))) then raise exception 'admin sees uploader inbox'; end if;
 if palma_private.can_upload_inbox((select v from pf where k='path')) then raise exception 'admin upload allowed'; end if;
 begin
  perform public.palma_get_inbox((select v::uuid from pf where k='firm'),(select v::uuid from pf where k='request'));
  raise exception 'admin read receipt';
 exception when insufficient_privilege then null; end;
 begin
  perform public.palma_finish_inbox((select v::uuid from pf where k='firm'),(select v::uuid from pf where k='request'));
  raise exception 'admin finalize';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Insert metadata as trusted fixture only; no scanner attestation.
insert into storage.objects(bucket_id,name,metadata)
 values('palma-inbox',(select v from pf where k='path'),'{"size":100,"mimetype":"application/pdf"}'::jsonb);
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-0000-0000-000000000001","session_id":"90000000-0000-0000-0000-000000000001"}',true);
do $$ declare r jsonb; begin
 r:=public.palma_finish_inbox((select v::uuid from pf where k='firm'),(select v::uuid from pf where k='request'));
 if r->>'state'<>'received_quarantined' then raise exception 'quarantine missing'; end if;
 if public.palma_finish_inbox((select v::uuid from pf where k='firm'),(select v::uuid from pf where k='request')) is distinct from r then raise exception 'finalize replay mismatch'; end if;
 if palma_private.can_upload_inbox((select v from pf where k='path')) then raise exception 'overwrite allowed'; end if;
 if exists(select 1 from storage.objects where bucket_id='palma-inbox') then raise exception 'quarantine object readable'; end if;
end $$;
reset role;
do $$ begin
 if (select count(*) from palma_private.audit_events where action='inbox.quarantined')<>1 then raise exception 'duplicate audit'; end if;
 if exists(select 1 from palma_private.outbox where action like 'inbox.%') then raise exception 'private event emitted'; end if;
end $$;
update public.memberships set active=false where workspace_id=(select v::uuid from pf where k='firm') and user_id='30000000-0000-0000-0000-000000000001';
set local role authenticated;
do $$ begin
 begin
  perform public.palma_get_inbox((select v::uuid from pf where k='firm'),(select v::uuid from pf where k='request'));
  raise exception 'revoked member read';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
\echo 'Private inbox SQL assertions passed'
