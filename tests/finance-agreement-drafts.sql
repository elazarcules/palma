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
insert into palma_private.finance_entities(id,workspace_id,label) values
 ((select v from ft where k='e'),(select v from ft where k='w'),'Entity A fixture'),
 ((select v from ft where k='e2'),(select v from ft where k='w'),'Entity B fixture'),
 ((select v from ft where k='e3'),(select v from ft where k='other'),'Other workspace fixture');
insert into palma_private.finance_terms_grants(workspace_id,entity_id,actor,permission) values
 ((select v from ft where k='w'),(select v from ft where k='e'),'10000000-0000-0000-0000-000000000091','edit'),
 ((select v from ft where k='w'),(select v from ft where k='e'),'10000000-0000-0000-0000-000000000092','read'),
 ((select v from ft where k='w'),(select v from ft where k='e2'),'10000000-0000-0000-0000-000000000091','edit');

insert into ft values('m',gen_random_uuid()),('m2',gen_random_uuid()),('empty',gen_random_uuid());
insert into public.matters(id,workspace_id,title) select v,(select v from ft where k='w'),'Synthetic matter' from ft where k in ('m','m2','empty');
insert into public.matter_intakes(workspace_id,matter_id,client_name,created_by,request_id)
 select (select v from ft where k='w'),v,'Synthetic client','10000000-0000-0000-0000-000000000091',gen_random_uuid() from ft where k in ('m','m2');
insert into public.matter_participants(workspace_id,matter_id,user_id)
 select (select v from ft where k='w'),v,'10000000-0000-0000-0000-000000000091' from ft where k in ('m','empty');
insert into public.matter_participants(workspace_id,matter_id,user_id) values
 ((select v from ft where k='w'),(select v from ft where k='m'),'10000000-0000-0000-0000-000000000092');
do $$begin
 if has_table_privilege('authenticated','palma_private.finance_agreement_versions','SELECT')
 or has_table_privilege('service_role','palma_private.finance_agreement_operations','INSERT')
 or has_function_privilege('anon','public.palma_finance_agreement_list(uuid,uuid,uuid,uuid)','EXECUTE')
 then raise exception 'Unexpected direct access';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$
declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');e2 uuid:=(select v from ft where k='e2');m uuid:=(select v from ft where k='m');m2 uuid:=(select v from ft where k='m2');emp uuid:=(select v from ft where k='empty');t uuid;r uuid;foreign_rate uuid;a uuid;op uuid:=gen_random_uuid();s jsonb;h jsonb;
 rates jsonb:='{"currency":"ILS","items":[{"level":"default","key":"default","rate":60000,"unit":6,"rounding":"up"}]}';
 tpl jsonb:='{"currency":"ILS","items":[{"id":"hour","kind":"hourly","unit":6,"rounding":"up"}]}';
begin
 s:=public.palma_finance_term_save(w,e,null,gen_random_uuid(),0,'fee-template','Fixture hourly','2026-01-01','2028-01-01',tpl);t:=(s->>'object')::uuid;
 s:=public.palma_finance_term_save(w,e,null,gen_random_uuid(),0,'rate-card','Fixture rate','2026-01-01','2028-01-01',rates);r:=(s->>'object')::uuid;
 s:=public.palma_finance_term_save(w,e2,null,gen_random_uuid(),0,'rate-card','Other entity','2026-01-01',null,rates);foreign_rate:=(s->>'object')::uuid;
 begin perform public.palma_finance_agreement_save(w,e,m,null,gen_random_uuid(),0,t,1,null,null,'2027-01-01','2028-01-01');raise exception 'Missing hourly rate allowed';exception when invalid_parameter_value then null;end;
 begin perform public.palma_finance_agreement_save(w,e,m,null,gen_random_uuid(),0,t,1,foreign_rate,1,'2027-01-01','2028-01-01');raise exception 'Cross entity rate allowed';exception when insufficient_privilege then null;end;
 begin perform public.palma_finance_agreement_save(w,e,m,null,gen_random_uuid(),0,t,1,r,1,'2027-01-01',null);raise exception 'Outside interval';exception when invalid_parameter_value then null;end;
 begin perform public.palma_finance_agreement_save(w,e,emp,null,gen_random_uuid(),0,t,1,r,1,'2027-01-01','2028-01-01');raise exception 'Missing intake allowed';exception when insufficient_privilege then null;end;
 begin perform public.palma_finance_agreement_save(w,e,m2,null,gen_random_uuid(),0,t,1,r,1,'2027-01-01','2028-01-01');raise exception 'Nonparticipant allowed';exception when insufficient_privilege then null;end;
 s:=public.palma_finance_agreement_save(w,e,m,null,op,0,t,1,r,1,'2027-01-01','2028-01-01');
 a:=(s->>'agreement')::uuid;insert into ft values('agreement',a),('template',t),('rate',r),('agreement-op',op);
 if s->>'state' is distinct from 'draft' or s->>'postable' is distinct from 'false' then raise exception 'Not inert';end if;
 s:=public.palma_finance_agreement_save(w,e,m,null,op,0,t,1,r,1,'2027-01-01','2028-01-01');if s->>'replayed' is distinct from 'true' or (s->>'agreement')::uuid<>a then raise exception 'Retry failed';end if;
 begin perform public.palma_finance_agreement_save(w,e,m,null,op,0,t,1,r,1,'2027-02-01','2028-01-01');raise exception 'Changed retry';exception when invalid_parameter_value then null;end;
 s:=public.palma_finance_term_save(w,e,r,gen_random_uuid(),1,'rate-card','New rate','2026-01-01','2028-01-01',jsonb_set(rates,'{items,0,rate}','65000'));
 s:=public.palma_finance_agreement_save(w,e,m,a,gen_random_uuid(),1,t,1,r,2,'2027-02-01','2028-01-01');if s->>'version' is distinct from '2' then raise exception 'Version failed';end if;
 s:=public.palma_finance_agreement_save(w,e,m,a,gen_random_uuid(),1,t,1,r,1,'2027-01-01','2028-01-01');if s->>'status' is distinct from 'conflict' then raise exception 'Stale accepted';end if;
 h:=public.palma_finance_agreement_history(w,e,m,a);if jsonb_array_length(h)<>2 or h#>>'{0,rate_version}' is distinct from '2' or h#>>'{1,rate_version}' is distinct from '1' then raise exception 'History changed';end if;
 if jsonb_array_length(public.palma_finance_agreement_history(w,e,m,a,2))<>1 or jsonb_array_length(public.palma_finance_agreement_list(w,e,m))<>1 then raise exception 'History/list';end if;
 h:=public.palma_finance_agreement_receipts(w,e,m);if jsonb_array_length(h)<>2 or h->0 ? 'request' then raise exception 'Receipt scope';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');m uuid:=(select v from ft where k='m');begin
 if jsonb_array_length(public.palma_finance_agreement_list(w,e,m))<>1 or jsonb_array_length(public.palma_finance_agreement_receipts(w,e,m))<>0 then raise exception 'Reader or receipt isolation';end if;
 begin perform public.palma_finance_agreement_save(w,e,m,null,gen_random_uuid(),0,(select v from ft where k='template'),1,(select v from ft where k='rate'),1,'2027-01-01','2028-01-01');raise exception 'Reader write';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 begin update palma_private.finance_agreement_versions set effective_from='2027-03-01';raise exception 'Mutable';exception when object_not_in_prerequisite_state then null;end;
end$$;
insert into palma_private.matter_denials(workspace_id,matter_id,user_id) values((select v from ft where k='w'),(select v from ft where k='m'),'10000000-0000-0000-0000-000000000091');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');m uuid:=(select v from ft where k='m');begin
 begin perform public.palma_finance_agreement_receipts(w,e,m);raise exception 'Denied receipt';exception when insufficient_privilege then null;end;
 begin perform public.palma_finance_agreement_save(w,e,m,null,(select v from ft where k='agreement-op'),0,(select v from ft where k='template'),1,(select v from ft where k='rate'),1,'2027-01-01','2028-01-01');raise exception 'Denied replay';exception when insufficient_privilege then null;end;
end$$;
rollback;
