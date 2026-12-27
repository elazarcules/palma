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

insert into palma_private.finance_review_grants(workspace_id,entity_id,actor) values
 ((select v from ft where k='w'),(select v from ft where k='e'),'10000000-0000-0000-0000-000000000091'),
 ((select v from ft where k='w'),(select v from ft where k='e'),'10000000-0000-0000-0000-000000000092');
do $$begin
 if has_table_privilege('authenticated','palma_private.finance_agreement_review_events','INSERT') or has_function_privilege('anon','public.palma_finance_review_command(uuid,uuid,uuid,uuid,integer,uuid,text)','EXECUTE') then raise exception 'Unexpected grants';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');m uuid:=(select v from ft where k='m');c uuid;p uuid;t uuid;a uuid;b jsonb;r jsonb;op uuid:=gen_random_uuid();begin
 r:=public.palma_party_command(w,gen_random_uuid(),'create',null,m,'Client fixture','individual','client',null);c:=(r->>'party')::uuid;
 r:=public.palma_party_command(w,gen_random_uuid(),'create',null,m,'Payer fixture','organization','payer',null);p:=(r->>'party')::uuid;
 r:=public.palma_finance_term_save(w,e,null,gen_random_uuid(),0,'fee-template','Fixed fixture','2026-01-01',null,'{"currency":"ILS","items":[{"id":"a","kind":"fixed","amount":50000}]}');t:=(r->>'object')::uuid;
 b:=jsonb_build_array(jsonb_build_object('party',c,'role','client'),jsonb_build_object('party',p,'role','payer'));
 r:=public.palma_finance_agreement_save_bound(w,e,m,null,gen_random_uuid(),0,t,1,null,null,'2027-01-01',null,b);a:=(r->>'agreement')::uuid;
 insert into ft values('a',a),('t',t),('c',c),('p',p),('submit-op',op);
 r:=public.palma_finance_review_status(w,e,m,a,1);if r->>'canSubmit' is distinct from 'true' or r->>'state' is distinct from 'draft' then raise exception 'Initial state %',r;end if;
 begin perform public.palma_finance_review_command(w,e,m,a,1,gen_random_uuid(),'approve');raise exception 'Unsubmitted approval';exception when insufficient_privilege then null;end;
 r:=public.palma_finance_review_command(w,e,m,a,1,op,'submit');if r->>'state' is distinct from 'in-review' or r->>'postable' is distinct from 'false' then raise exception 'Submission %',r;end if;
 r:=public.palma_finance_review_command(w,e,m,a,1,op,'submit');if r->>'replayed' is distinct from 'true' then raise exception 'Replay';end if;
 begin perform public.palma_finance_review_command(w,e,m,a,1,gen_random_uuid(),'approve');raise exception 'Self review';exception when insufficient_privilege then null;end;
 if jsonb_array_length(public.palma_finance_review_queue(w,e))<>0 then raise exception 'Self review queued';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');m uuid:=(select v from ft where k='m');a uuid:=(select v from ft where k='a');r jsonb;op uuid:=gen_random_uuid();begin
 r:=public.palma_finance_review_status(w,e,m,a,1);if r->>'canDecide' is distinct from 'true' then raise exception 'Reviewer unavailable';end if;
 if jsonb_array_length(public.palma_finance_review_queue(w,e))<>1 then raise exception 'Review queue missing';end if;
 begin perform public.palma_finance_review_command(w,e,m,a,1,gen_random_uuid(),'return');raise exception 'Missing reason accepted';exception when invalid_parameter_value then null;end;
 r:=public.palma_finance_review_decision(w,e,m,a,1,op,'return','Check proposed scope');if r->>'state' is distinct from 'changes-requested' then raise exception 'Return failed';end if;
 if r#>>'{events,1,reason}' is distinct from 'Check proposed scope' then raise exception 'Reason missing';end if;
 begin perform public.palma_finance_review_decision(w,e,m,a,1,op,'return','Changed reason');raise exception 'Changed reason replay';exception when invalid_parameter_value then null;end;
 if jsonb_array_length(public.palma_finance_review_queue(w,e))<>0 then raise exception 'Returned item still queued';end if;
 begin perform public.palma_finance_review_command(w,e,m,a,1,op,'approve');raise exception 'Changed replay';exception when invalid_parameter_value then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');m uuid:=(select v from ft where k='m');a uuid:=(select v from ft where k='a');b jsonb;r jsonb;begin
 b:=jsonb_build_array(jsonb_build_object('party',(select v from ft where k='c'),'role','client'),jsonb_build_object('party',(select v from ft where k='p'),'role','payer'));
 r:=public.palma_finance_agreement_save_bound(w,e,m,a,gen_random_uuid(),1,(select v from ft where k='t'),1,null,null,'2027-02-01',null,b);
 r:=public.palma_finance_review_status(w,e,m,a,2);if r->>'state' is distinct from 'draft' then raise exception 'Inherited review';end if;
 r:=public.palma_finance_review_command(w,e,m,a,1,gen_random_uuid(),'submit');if r->>'status' is distinct from 'conflict' then raise exception 'Stale review';end if;
 perform public.palma_finance_review_command(w,e,m,a,2,gen_random_uuid(),'submit');
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');m uuid:=(select v from ft where k='m');a uuid:=(select v from ft where k='a');r jsonb;op uuid:=gen_random_uuid();begin
 r:=public.palma_finance_review_command(w,e,m,a,2,op,'approve');if r->>'state' is distinct from 'internally-reviewed' or r->>'postable' is distinct from 'false' then raise exception 'Approval unsafe %',r;end if;
 if jsonb_array_length(public.palma_finance_review_queue(w,e))<>0 then raise exception 'Approved item still queued';end if;
 if public.palma_finance_snapshot_read(w,e,m,a,2)->>'canCreate' is distinct from 'false' then raise exception 'Reader snapshot write';end if;
 begin perform public.palma_finance_snapshot_create(w,e,m,a,2);raise exception 'Reader created snapshot';exception when insufficient_privilege then null;end;
 insert into ft values('approve-op',op);
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');m uuid:=(select v from ft where k='m');a uuid:=(select v from ft where k='a');r jsonb;begin
 r:=public.palma_finance_snapshot_create(w,e,m,a,2);
 if r#>>'{payload,review,state}' is distinct from 'internally-reviewed' or r->>'postable' is distinct from 'false' then raise exception 'Independent snapshot';end if;
 if public.palma_finance_snapshot_create(w,e,m,a,1)->>'status' is distinct from 'conflict' then raise exception 'Obsolete snapshot';end if;
 begin perform public.palma_finance_snapshot_read(w,e,(select v from ft where k='legacy'),a,2);raise exception 'Cross matter snapshot';exception when insufficient_privilege then null;end;
end$$;
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='e');m uuid:=(select v from ft where k='m');a uuid:=(select v from ft where k='a');r jsonb;old jsonb;op uuid:=gen_random_uuid();c jsonb:='{"identity":"Synthetic identity","scope":"Synthetic scope","fees":"Synthetic fees","payment":"Synthetic payment","expenses":"Synthetic expenses","trust":"Synthetic trust","tax":"Synthetic tax","changes":"Synthetic changes","termination":"Synthetic termination","signature":"Synthetic signature"}';begin
 if public.palma_finance_contract_read(w,e,m,a,2,null)->>'canEdit' is distinct from 'true' then raise exception 'Authoring unavailable';end if;
 begin perform public.palma_finance_contract_save(w,e,m,a,1,0,gen_random_uuid(),c);raise exception 'Obsolete draft';exception when insufficient_privilege then null;end;
 begin perform public.palma_finance_contract_save(w,e,m,a,2,0,gen_random_uuid(),c-'fees');raise exception 'Missing clause';exception when invalid_parameter_value then null;end;
 begin perform public.palma_finance_contract_save(w,e,m,a,2,0,gen_random_uuid(),c||'{"review":"private"}');raise exception 'Extra clause';exception when invalid_parameter_value then null;end;
 r:=public.palma_finance_contract_save(w,e,m,a,2,0,op,c);old:=r;
 if r->>'revision' is distinct from '1' or r->>'deliverable' is distinct from 'false' or r->>'postable' is distinct from 'false' or r#>>'{payload,clauses,fees}' is distinct from 'Synthetic fees' then raise exception 'Draft invalid';end if;
 if (r->'payload') ?| array['review','template','rate','matter','agreement','source_digest'] or exists(select 1 from jsonb_array_elements(r#>'{payload,parties}') p where p ? 'party') then raise exception 'Internal metadata leaked';end if;
 if public.palma_finance_contract_save(w,e,m,a,2,0,op,c)->>'replayed' is distinct from 'true' then raise exception 'Replay';end if;
 begin perform public.palma_finance_contract_save(w,e,m,a,2,0,op,jsonb_set(c,'{fees}','"Changed"'));raise exception 'Changed replay';exception when invalid_parameter_value then null;end;
 r:=public.palma_finance_contract_save(w,e,m,a,2,1,gen_random_uuid(),jsonb_set(c,'{fees}','"Revised fees"'));
 if r->>'revision' is distinct from '2' or r#>>'{payload,clauses,fees}' is distinct from 'Revised fees' then raise exception 'Revision failed';end if;
 if public.palma_finance_contract_read(w,e,m,a,2,1)->>'digest' is distinct from old->>'digest' then raise exception 'Old revision changed';end if;
 if public.palma_finance_contract_save(w,e,m,a,2,1,gen_random_uuid(),c)->>'status' is distinct from 'conflict' then raise exception 'Stale revision';end if;
end$$;
reset role;
do $$begin
 if has_table_privilege('authenticated','palma_private.finance_contract_drafts','SELECT') or has_function_privilege('anon','public.palma_finance_contract_read(uuid,uuid,uuid,uuid,integer,integer)','EXECUTE') then raise exception 'Contract direct access';end if;
 begin update palma_private.finance_contract_drafts set clauses='{}';raise exception 'Mutable contract';exception when object_not_in_prerequisite_state then null;end;
end$$;
update palma_private.finance_review_grants set active=false where actor='10000000-0000-0000-0000-000000000092';
do $$begin
 begin delete from palma_private.finance_agreement_review_events;raise exception 'Mutable review history';exception when object_not_in_prerequisite_state then null;end;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$begin
 if jsonb_array_length(public.palma_finance_review_queue((select v from ft where k='w'),(select v from ft where k='e')))<>0 then raise exception 'Revoked reviewer queue';end if;
 begin perform public.palma_finance_review_command((select v from ft where k='w'),(select v from ft where k='e'),(select v from ft where k='m'),(select v from ft where k='a'),2,(select v from ft where k='approve-op'),'approve');raise exception 'Revoked replay';exception when insufficient_privilege then null;end;
end$$;
rollback;
