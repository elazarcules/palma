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


insert into ft values('m',gen_random_uuid()),('legacy',gen_random_uuid()),('hidden',gen_random_uuid());
insert into public.matters(id,workspace_id,title) select v,(select v from ft where k='w'),'Synthetic matter '||k from ft where k in ('m','legacy','hidden');
insert into public.matter_participants(workspace_id,matter_id,user_id,can_share)
 select (select v from ft where k='w'),v,'10000000-0000-0000-0000-000000000091',true from ft where k in ('m','legacy');
insert into public.matter_participants(workspace_id,matter_id,user_id,can_share) values
 ((select v from ft where k='w'),(select v from ft where k='m'),'10000000-0000-0000-0000-000000000092',false);
insert into public.matter_intakes(workspace_id,matter_id,client_name,created_by,request_id)
 values((select v from ft where k='w'),(select v from ft where k='legacy'),'Legacy fixture','10000000-0000-0000-0000-000000000091',gen_random_uuid());
do $$begin
 if has_table_privilege('authenticated','palma_private.finance_agreement_parties','SELECT')
 or has_function_privilege('authenticated','palma_private.finance_agreement_save_core(uuid,uuid,uuid,uuid,uuid,integer,uuid,integer,uuid,integer,date,date,jsonb)','EXECUTE')
 or has_function_privilege('anon','public.palma_finance_agreement_parties(uuid,uuid,uuid,uuid,integer)','EXECUTE') then raise exception 'Direct access';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$
declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');m uuid:=(select v from ft where k='m');l uuid:=(select v from ft where k='legacy');
 c uuid;p uuid;p2 uuid;other uuid;t uuid;a uuid;la uuid;op uuid:=gen_random_uuid();r jsonb;b jsonb;b2 jsonb;h jsonb;
begin
 r:=public.palma_party_command(w,gen_random_uuid(),'create',null,m,'Client fixture','individual','client',null);c:=(r->>'party')::uuid;
 r:=public.palma_party_command(w,gen_random_uuid(),'create',null,m,'Payer fixture','organization','payer',null);p:=(r->>'party')::uuid;
 r:=public.palma_party_command(w,gen_random_uuid(),'create',null,m,'Second payer fixture','individual','payer',null);p2:=(r->>'party')::uuid;
 r:=public.palma_party_command(w,gen_random_uuid(),'create',null,l,'Other matter payer','individual','payer',null);other:=(r->>'party')::uuid;
 r:=public.palma_finance_term_save(w,e,null,gen_random_uuid(),0,'fee-template','Fixed fixture','2026-01-01',null,'{"currency":"ILS","items":[{"id":"a","kind":"fixed","amount":50000}]}');t:=(r->>'object')::uuid;
 b:=jsonb_build_array(jsonb_build_object('party',c,'role','client'),jsonb_build_object('party',p,'role','payer'));
 b2:=jsonb_build_array(b->0,jsonb_build_object('party',p2,'role','payer'));
 begin perform public.palma_finance_agreement_save_bound(w,e,m,null,gen_random_uuid(),0,t,1,null,null,'2027-01-01',null,jsonb_build_array(b->0,b->0));raise exception 'Duplicate binding';exception when invalid_parameter_value then null;end;
 begin perform public.palma_finance_agreement_save_bound(w,e,m,null,gen_random_uuid(),0,t,1,null,null,'2027-01-01',null,jsonb_build_array(b->0,jsonb_build_object('party',other,'role','payer')));raise exception 'Other matter party';exception when insufficient_privilege then null;end;
 begin perform public.palma_finance_agreement_save_bound(w,e,m,null,gen_random_uuid(),0,t,1,null,null,'2027-01-01',null,jsonb_build_array(b->0,jsonb_build_object('party',c,'role','payer')));raise exception 'Inferred payer';exception when insufficient_privilege then null;end;
 begin perform public.palma_finance_agreement_save_bound(w,e,m,null,gen_random_uuid(),0,t,1,null,null,'2027-01-01',null,b||jsonb_build_array(jsonb_build_object('party',p2,'role','payer','approved',true)));raise exception 'Extra field';exception when invalid_parameter_value then null;end;
 r:=public.palma_finance_agreement_save_bound(w,e,m,null,op,0,t,1,null,null,'2027-01-01',null,b);a:=(r->>'agreement')::uuid;
 if r->>'partyBinding' is distinct from 'explicit-draft' or r->>'postable' is distinct from 'false' then raise exception 'Bound draft not inert';end if;
 insert into ft values('agreement',a),('template',t),('bound-op',op);
 r:=public.palma_finance_agreement_save_bound(w,e,m,null,op,0,t,1,null,null,'2027-01-01',null,jsonb_build_array(b->1,b->0));
 if r->>'replayed' is distinct from 'true' or (r->>'agreement')::uuid<>a then raise exception 'Normalized replay failed';end if;
 begin perform public.palma_finance_agreement_save_bound(w,e,m,null,op,0,t,1,null,null,'2027-01-01',null,b2);raise exception 'Changed replay';exception when invalid_parameter_value then null;end;
 r:=public.palma_finance_agreement_save_bound(w,e,m,a,gen_random_uuid(),1,t,1,null,null,'2027-02-01',null,b2);
 if r->>'version' is distinct from '2' then raise exception 'Version missing';end if;
 h:=public.palma_finance_agreement_parties(w,e,m,a,1);
 if not exists(select 1 from jsonb_array_elements(h->'parties') q where q->>'party'=p::text and q->>'role'='payer') or jsonb_array_length(h->'parties')<>2 then raise exception 'Old payer lost';end if;
 h:=public.palma_finance_agreement_parties(w,e,m,a,2);
 if not exists(select 1 from jsonb_array_elements(h->'parties') q where q->>'party'=p2::text and q->>'role'='payer') or jsonb_array_length(h->'parties')<>2 then raise exception 'New payer missing';end if;
 r:=public.palma_finance_agreement_save_bound(w,e,m,a,gen_random_uuid(),1,t,1,null,null,'2027-02-01',null,b);
 if r->>'status' is distinct from 'conflict' then raise exception 'Stale version';end if;
 begin perform public.palma_finance_agreement_save(w,e,m,a,gen_random_uuid(),2,t,1,null,null,'2027-02-01',null);raise exception 'Canonical matter legacy bypass';exception when insufficient_privilege then null;end;
 r:=public.palma_finance_agreement_save(w,e,l,null,gen_random_uuid(),0,t,1,null,null,'2027-01-01',null);la:=(r->>'agreement')::uuid;
 if public.palma_finance_agreement_parties(w,e,l,la,1)->>'binding' is distinct from 'unbound-legacy-draft' then raise exception 'Inferred legacy roles';end if;
 -- Upgrade legacy by new version, never change old version.
 c:=(select (x->>'id')::uuid from jsonb_array_elements(public.palma_matter_party_list(w,l)) x where x->'roles' ? 'client');
 b:=jsonb_build_array(jsonb_build_object('party',c,'role','client'),jsonb_build_object('party',other,'role','payer'));
 r:=public.palma_finance_agreement_save_bound(w,e,l,la,gen_random_uuid(),1,t,1,null,null,'2027-01-01',null,b);
 if r->>'version' is distinct from '2' then raise exception 'Legacy upgrade failed';end if;
 begin perform public.palma_finance_agreement_save(w,e,l,la,gen_random_uuid(),2,t,1,null,null,'2027-01-01',null);raise exception 'Unbound downgrade';exception when invalid_parameter_value then null;end;
 if public.palma_finance_agreement_parties(w,e,l,la,1)->>'binding' is distinct from 'unbound-legacy-draft' then raise exception 'Legacy history rewritten';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');m uuid:=(select v from ft where k='m');a uuid:=(select v from ft where k='agreement');begin
 if public.palma_finance_agreement_parties(w,e,m,a,1)->>'binding' is distinct from 'explicit-draft' then raise exception 'Reader scope';end if;
 begin perform public.palma_finance_agreement_parties(w,e,(select v from ft where k='legacy'),a,1);raise exception 'Other matter read';exception when insufficient_privilege then null;end;
 begin perform public.palma_finance_agreement_save_bound(w,e,m,null,gen_random_uuid(),0,(select v from ft where k='template'),1,null,null,'2027-01-01',null,'[]');raise exception 'Reader write';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 begin delete from palma_private.finance_agreement_parties where agreement_id=(select v from ft where k='agreement');raise exception 'Mutable binding';exception when object_not_in_prerequisite_state then null;end;
end$$;
rollback;
