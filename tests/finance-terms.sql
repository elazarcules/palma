\set ON_ERROR_STOP on
begin;
do $$begin
 if has_table_privilege('authenticated','palma_private.finance_term_versions','SELECT')
 or has_table_privilege('authenticated','palma_private.finance_term_versions','INSERT')
 or has_table_privilege('service_role','palma_private.finance_term_versions','UPDATE')
 or has_function_privilege('anon','public.palma_finance_term_save(uuid,uuid,uuid,uuid,integer,text,text,date,date,jsonb)','EXECUTE')
 or has_function_privilege('anon','public.palma_finance_term_entities(uuid,uuid)','EXECUTE')
 or has_function_privilege('authenticated','palma_private.finance_terms_access(uuid,uuid,boolean)','EXECUTE') then raise exception 'Finance direct privilege';end if;
end$$;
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
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$
declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');e2 uuid:=(select v from ft where k='e2');
 op uuid:=(select v from ft where k='op');o uuid;r jsonb;h jsonb;
 terms jsonb:='{"currency":"ILS","items":[{"level":"default","key":"default","rate":60000,"unit":6,"rounding":"up"}]}';
 updated jsonb:='{"currency":"ILS","items":[{"level":"default","key":"default","rate":65000,"unit":6,"rounding":"up"}]}';
begin
 if jsonb_array_length(public.palma_finance_term_entities(w))<>2 then raise exception 'Editor entity discovery';end if;
 r:=public.palma_finance_term_save(w,e,null,op,0,'rate-card','Fixture rate','2026-01-01',null,terms);
 if r->>'status' is distinct from 'saved' or r->>'postable' is distinct from 'false' or r->>'state' is distinct from 'draft' then raise exception 'Unexpected save %',r;end if;
 o:=(r->>'object')::uuid;insert into ft values('object',o);
 r:=public.palma_finance_term_save(w,e,null,op,0,'rate-card','Fixture rate','2026-01-01',null,terms);
 if r->>'replayed' is distinct from 'true' or (r->>'object')::uuid is distinct from o then raise exception 'Replay mismatch';end if;
 begin perform public.palma_finance_term_save(w,e,null,op,0,'rate-card','Different','2026-01-01',null,terms);raise exception 'Changed operation accepted';exception when invalid_parameter_value then null;end;
 begin perform public.palma_finance_term_save(w,e2,null,op,0,'rate-card','Fixture rate','2026-01-01',null,terms);raise exception 'Cross-entity replay accepted';exception when invalid_parameter_value then null;end;
 r:=public.palma_finance_term_save(w,e,o,gen_random_uuid(),1,'rate-card','Fixture rate 2','2027-01-01',null,updated);
 if r->>'version' is distinct from '2' then raise exception 'Version missing';end if;
 r:=public.palma_finance_term_save(w,e,o,gen_random_uuid(),1,'rate-card','Stale','2027-01-01',null,terms);
 if r->>'status' is distinct from 'conflict' then raise exception 'Stale save accepted';end if;
 h:=public.palma_finance_term_history(w,e,o);
 if jsonb_array_length(h)<>2 or h#>>'{0,terms,items,0,rate}' is distinct from '65000' or h#>>'{1,terms,items,0,rate}' is distinct from '60000' then raise exception 'History overwritten %',h;end if;
 if public.palma_finance_term_version(w,e,o,1)#>>'{terms,items,0,rate}' is distinct from '60000' then raise exception 'Exact version mismatch';end if;
 if jsonb_array_length(public.palma_finance_term_receipts(w,e))<>2 then raise exception 'Receipt count mismatch';end if;
 if jsonb_array_length(public.palma_finance_term_history(w,e,o,2))<>1 then raise exception 'History cursor';end if;
 if jsonb_array_length(public.palma_finance_term_list(w,e2))<>0 then raise exception 'Cross-entity listing';end if;
 begin perform public.palma_finance_term_history(w,e2,o);raise exception 'Cross-entity history';exception when insufficient_privilege then null;end;
 begin perform public.palma_finance_term_save(w,e2,o,gen_random_uuid(),2,'rate-card','Other','2027-01-01',null,terms);raise exception 'Cross-entity version';exception when insufficient_privilege then null;end;
 begin perform public.palma_finance_term_save(w,e,null,gen_random_uuid(),0,'rate-card','Bad','2027-01-01',null,terms||'{"approved":true}'::jsonb);raise exception 'Unknown field';exception when invalid_parameter_value then null;end;
 begin perform public.palma_finance_term_save(w,e,null,gen_random_uuid(),0,'rate-card','Bad','2027-01-01',null,jsonb_set(terms,'{items,0,rate}','60000.5'));raise exception 'Fractional agorot';exception when invalid_parameter_value then null;end;
 begin perform public.palma_finance_term_save(w,e,null,gen_random_uuid(),0,'rate-card','Bad','2027-01-01',null,jsonb_set(terms,'{items}',(terms->'items')||(terms->'items')));raise exception 'Duplicate rate key';exception when invalid_parameter_value then null;end;
 begin perform public.palma_finance_term_save(w,e,null,gen_random_uuid(),0,'rate-card','Bad','2027-01-01','2026-01-01',terms);raise exception 'Inverted dates';exception when invalid_parameter_value then null;end;
 r:=public.palma_finance_term_save(w,e,null,gen_random_uuid(),0,'fee-template','Combined fixture','2027-01-01',null,'{"currency":"ILS","items":[{"id":"a","kind":"hourly","unit":6,"rounding":"up"},{"id":"b","kind":"fixed","amount":500000},{"id":"c","kind":"retainer","amount":500000,"includedMinutes":600,"overageRate":60000},{"id":"d","kind":"success","basisPoints":1000},{"id":"e","kind":"pro-bono"}]}');
 if r->>'state' is distinct from 'draft' or r->>'postable' is distinct from 'false' then raise exception 'Template activation';end if;
 begin perform public.palma_finance_term_save(w,e,null,gen_random_uuid(),0,'fee-template','Bad','2027-01-01',null,'{"currency":"ILS","items":[{"id":"a","kind":"success","basisPoints":1000,"eventConfirmed":true}]}');raise exception 'Unverified event stored';exception when invalid_parameter_value then null;end;
end$$;
reset role;
do $$begin
 begin update palma_private.finance_term_versions set title='Mutated' where object_id=(select v from ft where k='object');raise exception 'Immutable version overwritten';exception when object_not_in_prerequisite_state then null;end;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');begin
 if jsonb_array_length(public.palma_finance_term_receipts(w,e))<>0 then raise exception 'Reader receipt isolation';end if;
 if jsonb_array_length(public.palma_finance_term_entities(w))<>1 or public.palma_finance_term_entities(w)#>>'{0,permission}' is distinct from 'read' then raise exception 'Reader entity discovery';end if;
 if jsonb_array_length(public.palma_finance_term_list(w,e))<>2 then raise exception 'Reader list denied';end if;
 begin perform public.palma_finance_term_save(w,e,null,gen_random_uuid(),0,'rate-card','Reader','2027-01-01',null,'{}');raise exception 'Reader edited';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000093',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000093","session_id":"90000000-0000-0000-0000-000000000093"}',true);
do $$begin
 if jsonb_array_length(public.palma_finance_term_entities((select v from ft where k='w')))<>0 then raise exception 'Owner discovered restricted entity';end if;
 begin perform public.palma_finance_term_list((select v from ft where k='w'),(select v from ft where k='e'));raise exception 'Owner inherited finance access';exception when insufficient_privilege then null;end;
end$$;
reset role;
update palma_private.finance_terms_grants set active=false where actor='10000000-0000-0000-0000-000000000091' and entity_id=(select v from ft where k='e');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');begin
 if jsonb_array_length(public.palma_finance_term_entities(w))<>1 then raise exception 'Revoked entity discovery';end if;
 begin perform public.palma_finance_term_list(w,e);raise exception 'Revoked read';exception when insufficient_privilege then null;end;
 begin perform public.palma_finance_term_save(w,e,null,(select v from ft where k='op'),0,'rate-card','Fixture rate','2026-01-01',null,'{"currency":"ILS","items":[{"level":"default","key":"default","rate":60000,"unit":6,"rounding":"up"}]}');raise exception 'Revoked replay';exception when insufficient_privilege then null;end;
 begin perform public.palma_finance_term_list((select v from ft where k='other'),(select v from ft where k='e3'));raise exception 'Other workspace no explicit grant';exception when insufficient_privilege then null;end;
end$$;
rollback;
