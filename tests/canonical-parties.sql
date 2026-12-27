\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('10000000-0000-0000-0000-000000000091','finance-edit@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000092','finance-read@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000093','finance-owner@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000091','10000000-0000-0000-0000-000000000091',now(),now()),
 ('90000000-0000-0000-0000-000000000092','10000000-0000-0000-0000-000000000092',now(),now()),
 ('90000000-0000-0000-0000-000000000093','10000000-0000-0000-0000-000000000093',now(),now());
create temp table ft(k text primary key,v uuid not null);
grant select,insert on ft to authenticated;
insert into ft values('w',gen_random_uuid()),('other',gen_random_uuid()),('e',gen_random_uuid()),('e2',gen_random_uuid()),('e3',gen_random_uuid()),('op',gen_random_uuid());
insert into public.workspaces(id,name,kind) select v,'Finance fixture','firm' from ft where k in ('w','other');
insert into public.memberships(workspace_id,user_id,role) values
 ((select v from ft where k='w'),'10000000-0000-0000-0000-000000000091','lawyer'),
 ((select v from ft where k='w'),'10000000-0000-0000-0000-000000000092','staff'),
 ((select v from ft where k='w'),'10000000-0000-0000-0000-000000000093','owner'),
 ((select v from ft where k='other'),'10000000-0000-0000-0000-000000000091','owner');

insert into ft values('m',gen_random_uuid()),('m2',gen_random_uuid()),('hidden',gen_random_uuid());
insert into public.matters(id,workspace_id,title) select v,(select v from ft where k='w'),'Synthetic matter '||k from ft where k in ('m','m2','hidden');
insert into public.matter_participants(workspace_id,matter_id,user_id,can_share)
 select (select v from ft where k='w'),v,'10000000-0000-0000-0000-000000000091',true from ft where k in ('m','m2');
insert into public.matter_participants(workspace_id,matter_id,user_id,can_share) values
 ((select v from ft where k='w'),(select v from ft where k='m'),'10000000-0000-0000-0000-000000000092',false);
-- Identical legacy names must not become one identity or grant global access.
insert into public.matter_intakes(workspace_id,matter_id,client_name,created_by,request_id)
 select (select v from ft where k='w'),v,'Same synthetic name','10000000-0000-0000-0000-000000000091',gen_random_uuid() from ft where k in ('m','hidden');
do $$begin
 if (select count(distinct party_id) from palma_private.intake_party_origins where workspace_id=(select v from ft where k='w'))<>2 then raise exception 'Legacy names merged';end if;
 if exists(select 1 from palma_private.party_grants where workspace_id=(select v from ft where k='w')) then raise exception 'Legacy import expanded grants';end if;
 if has_table_privilege('authenticated','palma_private.parties','SELECT') or has_table_privilege('service_role','palma_private.matter_parties','INSERT') or has_function_privilege('anon','public.palma_party_list(uuid,uuid)','EXECUTE') then raise exception 'Direct access';end if;
end$$;
insert into ft select 'legacy',party_id from palma_private.intake_party_origins where matter_id=(select v from ft where k='m');
insert into ft select 'hidden-party',party_id from palma_private.intake_party_origins where matter_id=(select v from ft where k='hidden');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$
declare w uuid:=(select v from ft where k='w');m uuid:=(select v from ft where k='m');m2 uuid:=(select v from ft where k='m2');other uuid:=(select v from ft where k='other');p uuid;r jsonb;op uuid:=gen_random_uuid();nm uuid;pp uuid;legacy uuid:=(select v from ft where k='legacy');
begin
 if public.palma_party_capabilities(w)->>'can_create' is distinct from 'true' then raise exception 'Party creator capability';end if;
 if public.palma_matter_party_capabilities(w,m)->>'can_link' is distinct from 'true' then raise exception 'Editor capability';end if;
 if jsonb_array_length(public.palma_party_list(w))<>1 then raise exception 'Hidden legacy party leaked';end if;
 begin perform public.palma_party_command(w,gen_random_uuid(),'link',legacy,m2,null,null,'client',null);raise exception 'Inferred link grant';exception when insufficient_privilege then null;end;
 r:=public.palma_party_command(w,op,'create',null,null,'Synthetic organization','organization',null,null);p:=(r->>'party')::uuid;
 insert into ft values('party',p),('create-op',op);
 if r->>'matter' is not null or jsonb_array_length(public.palma_party_matter_list(w,p))<>0 then raise exception 'Standalone party linked unexpectedly';end if;
 r:=public.palma_party_command(w,op,'create',null,null,'Synthetic organization','organization',null,null);
 if r->>'replayed' is distinct from 'true' or (r->>'party')::uuid<>p then raise exception 'Replay failure';end if;
 begin perform public.palma_party_command(w,op,'create',null,null,'Changed name','organization',null,null);raise exception 'Changed replay accepted';exception when invalid_parameter_value then null;end;
 perform public.palma_party_command(w,gen_random_uuid(),'link',p,m,null,null,'client',null);
 perform public.palma_party_command(w,gen_random_uuid(),'link',p,m,null,null,'payer',null);
 perform public.palma_party_command(w,gen_random_uuid(),'link',p,m2,null,null,'client',null);
 r:=public.palma_party_command(w,gen_random_uuid(),'create',null,m,'Synthetic beneficiary','individual','beneficiary',null);pp:=(r->>'party')::uuid;
 r:=public.palma_party_command(w,gen_random_uuid(),'new-matter',p,null,null,null,'client','New synthetic matter');nm:=(r->>'matter')::uuid;
 insert into ft values('new-matter',nm),('beneficiary',pp);
 if jsonb_array_length(public.palma_party_matter_list(w,p))<>3 then raise exception 'Multiple matter links missing';end if;
 if jsonb_array_length(public.palma_matter_party_list(w,m))<>3 then raise exception 'Multiple parties missing';end if;
 if not exists(select 1 from jsonb_array_elements(public.palma_matter_party_list(w,m)) x where x->>'id'=p::text and x->'roles'='["client","payer"]'::jsonb) then raise exception 'Multiple roles missing';end if;
 begin perform public.palma_party_command(other,gen_random_uuid(),'new-matter',p,null,null,null,'client','Other workspace');raise exception 'Cross workspace link';exception when insufficient_privilege then null;end;
 begin perform public.palma_party_command(w,gen_random_uuid(),'link',p,(select v from ft where k='hidden'),null,null,'client',null);raise exception 'Hidden matter link';exception when insufficient_privilege then null;end;
 begin perform public.palma_party_command(w,gen_random_uuid(),'link',p,m,null,null,'tax-approved',null);raise exception 'Unknown role';exception when invalid_parameter_value then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$declare w uuid:=(select v from ft where k='w');p uuid:=(select v from ft where k='party');m uuid:=(select v from ft where k='m');begin
 if public.palma_party_capabilities(w)->>'can_create' is distinct from 'false' or jsonb_array_length(public.palma_party_receipts(w))<>0 then raise exception 'Reader capability/receipt isolation';end if;
 if public.palma_matter_party_capabilities(w,m)->>'can_link' is distinct from 'false' then raise exception 'Reader capability';end if;
 if jsonb_array_length(public.palma_party_list(w))<>3 then raise exception 'Reader party scope';end if;
 if jsonb_array_length(public.palma_party_matter_list(w,p))<>1 or public.palma_party_matter_list(w,p)#>>'{0,id}' is distinct from m::text then raise exception 'Other matter association leaked';end if;
 begin perform public.palma_matter_party_list(w,(select v from ft where k='m2'));raise exception 'Hidden matter read';exception when insufficient_privilege then null;end;
 begin perform public.palma_party_command(w,gen_random_uuid(),'link',p,m,null,null,'service-recipient',null);raise exception 'Reader linked';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000093',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000093","session_id":"90000000-0000-0000-0000-000000000093"}',true);
do $$begin
 if jsonb_array_length(public.palma_party_list((select v from ft where k='w')))<>0 then raise exception 'Owner implicit directory access';end if;
end$$;
reset role;
insert into palma_private.matter_denials(workspace_id,matter_id,user_id) values((select v from ft where k='w'),(select v from ft where k='m'),'10000000-0000-0000-0000-000000000092');
update palma_private.party_grants set active=false where party_id=(select v from ft where k='party');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$begin
 if jsonb_array_length(public.palma_party_list((select v from ft where k='w')))<>0 then raise exception 'Denied matter retains derived access';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');begin
 begin perform public.palma_party_command(w,(select v from ft where k='create-op'),'create',null,null,'Synthetic organization','organization',null,null);raise exception 'Revoked replay accepted';exception when insufficient_privilege then null;end;
 if not exists(select 1 from jsonb_array_elements(public.palma_party_receipts(w)) x where x->>'operation_id'=(select v::text from ft where k='create-op') and not (x ? 'request')) then raise exception 'Authorized receipt missing';end if;
 if not exists(select 1 from jsonb_array_elements(public.palma_party_list(w)) x where x->>'id'=(select v::text from ft where k='party') and x->>'can_link'='false') then raise exception 'Read/link independence';end if;
end$$;
rollback;
