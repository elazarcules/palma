\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('10000000-0000-0000-0000-000000000091','owner@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000092','staff@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000093','other@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000091','10000000-0000-0000-0000-000000000091',now(),now()),
 ('90000000-0000-0000-0000-000000000092','10000000-0000-0000-0000-000000000092',now(),now()),
 ('90000000-0000-0000-0000-000000000093','10000000-0000-0000-0000-000000000093',now(),now());
create temp table ft(k text primary key,v uuid not null);
grant select,insert on ft to authenticated;
insert into ft values('w',gen_random_uuid()),('other',gen_random_uuid()),('op',gen_random_uuid()),('default',gen_random_uuid());
insert into public.workspaces(id,name,kind) select v,'Synthetic '||k,'firm' from ft where k in ('w','other');
insert into public.memberships(workspace_id,user_id,role) values
 ((select v from ft where k='w'),'10000000-0000-0000-0000-000000000091','owner'),
 ((select v from ft where k='w'),'10000000-0000-0000-0000-000000000092','staff'),
 ((select v from ft where k='other'),'10000000-0000-0000-0000-000000000093','owner');
create temp table fixture(layout jsonb);
grant select on fixture to authenticated;
insert into fixture select jsonb_build_object('title','Synthetic stationery','margins','{"top":18,"right":18,"bottom":18,"left":18}'::jsonb,'header',jsonb_build_object('style',s,'rows',jsonb_build_array(jsonb_build_object('field','office-name','text','Synthetic office','style',null),jsonb_build_object('field','phone','text','000-000','style',s))),'footer',jsonb_build_object('style',s,'rows',jsonb_build_array(jsonb_build_object('field','page-number','text','{page}','style',null)))) from (select '{"font":"sans","size":11,"color":"#202020","lineHeight":1.3,"align":"start","direction":"rtl","bold":false,"underline":false,"strike":false,"slant":"normal","gap":2}'::jsonb s) q;
insert into ft values('entity',gen_random_uuid()),('branch',gen_random_uuid()),('general',gen_random_uuid()),('special',gen_random_uuid());
insert into palma_private.finance_entities(id,workspace_id,label) values((select v from ft where k='entity'),(select v from ft where k='w'),'Synthetic issuer');
insert into palma_private.finance_terms_grants(workspace_id,entity_id,actor,permission) values((select v from ft where k='w'),(select v from ft where k='entity'),'10000000-0000-0000-0000-000000000091','edit');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');b uuid:=(select v from ft where k='branch');e uuid:=(select v from ft where k='entity');g uuid:=(select v from ft where k='general');t uuid:=(select v from ft where k='special');l jsonb:=(select layout from fixture);labels jsonb:='{"he":"Synthetic branch HE","en":"Synthetic branch EN","ar":"Synthetic branch AR"}';op uuid:=gen_random_uuid();d uuid:=gen_random_uuid();begin
 if public.palma_office_branch_save(w,b,0,op,labels)->>'revision' is distinct from '1' or public.palma_office_branch_save(w,b,0,op,labels)->>'replayed' is distinct from 'true' then raise exception 'Branch save/replay';end if;
 if public.palma_office_branch_save(w,b,0,gen_random_uuid(),labels)->>'status' is distinct from 'conflict' then raise exception 'Branch stale';end if;
 begin perform public.palma_office_branch_save(w,b,1,gen_random_uuid(),labels-'ar');raise exception 'Missing language';exception when invalid_parameter_value then null;end;
 perform public.palma_letterhead_named_save(w,g,'he','general',0,gen_random_uuid(),l);
 perform public.palma_letterhead_named_save(w,t,'he','contract',0,gen_random_uuid(),l);
 perform public.palma_letterhead_family_default(w,g,'he','general',0,gen_random_uuid());
 perform public.palma_letterhead_scope_default(w,'branch',b,'he','contract',t,0,d);
 if public.palma_letterhead_scope_default(w,'branch',b,'he','contract',t,0,d)->>'replayed' is distinct from 'true' then raise exception 'Default replay';end if;
 if public.palma_letterhead_scoped_select(w,'branch',b,'he','contract','auto',null,null)->>'template' is distinct from t::text then raise exception 'Branch precedence';end if;
 if public.palma_letterhead_scoped_select(w,'branch',b,'he','report','auto',null,null)->>'template' is distinct from g::text then raise exception 'Workspace fallback';end if;
 if public.palma_letterhead_scoped_select(w,'branch',b,'en','contract','auto',null,null)->>'status' is distinct from 'missing' then raise exception 'Wrong language';end if;
 if public.palma_letterhead_scoped_select(w,'branch',b,'he','contract','named',g,1)->>'template' is distinct from g::text then raise exception 'Explicit override';end if;
 perform public.palma_letterhead_scope_default(w,'entity',e,'he','contract',t,0,gen_random_uuid());
 if public.palma_letterhead_scoped_select(w,'entity',e,'he','contract','auto',null,null)->>'template' is distinct from t::text then raise exception 'Entity precedence';end if;
 if public.palma_letterhead_context_select(w,b,e,'he','contract','auto',null,null)->>'selectionScope' is distinct from 'entity' then raise exception 'Combined entity precedence';end if;
 perform public.palma_letterhead_scope_default(w,'entity',e,'he','contract',g,1,gen_random_uuid());
 if public.palma_letterhead_context_select(w,b,e,'he','contract','auto',null,null)->>'template' is distinct from g::text then raise exception 'Combined wrong template';end if;
 perform public.palma_letterhead_scope_default(w,'entity',e,'he','contract',null,2,gen_random_uuid());
 if public.palma_letterhead_context_select(w,b,e,'he','contract','auto',null,null)->>'template' is distinct from t::text then raise exception 'Combined branch fallback';end if;
 perform public.palma_letterhead_scope_default(w,'entity',e,'he','contract',t,3,gen_random_uuid());
 if public.palma_letterhead_context_select(w,b,e,'he','contract','none',null,null)->>'status' is distinct from 'none' then raise exception 'Combined explicit none';end if;
 if public.palma_letterhead_context_select(w,b,e,'ar','contract','auto',null,null)->>'status' is distinct from 'missing' then raise exception 'Combined wrong language';end if;
 declare cid uuid:=gen_random_uuid();op2 uuid:=gen_random_uuid();contacts jsonb;layout2 jsonb;h text;r jsonb;begin
  contacts:=jsonb_build_array(jsonb_build_object('id',cid,'field','office-name','text','Synthetic office'));
  r:=public.palma_branch_profile_save(w,b,'he',0,op2,contacts);
  if r->>'revision' is distinct from '1' or public.palma_branch_profile_save(w,b,'he',0,op2,contacts)->>'replayed' is distinct from 'true' then raise exception 'Branch profile replay';end if;
  layout2:=jsonb_set(l,'{header,rows,0,profile}',jsonb_build_object('branch',b,'id',cid,'revision',1));
  r:=public.palma_letterhead_named_save(w,t,'he','contract',1,gen_random_uuid(),layout2);h:=r->>'digest';
  if r->>'revision' is distinct from '2' or r#>>'{layout,header,rows,0,profile,branch}' is distinct from b::text then raise exception 'Branch provenance';end if;
  begin perform public.palma_letterhead_named_save(w,t,'he','contract',2,gen_random_uuid(),jsonb_set(layout2,'{header,rows,0,text}','"Forged"'));raise exception 'Forged branch provenance';exception when invalid_parameter_value then null;end;
  begin perform public.palma_letterhead_named_save(w,gen_random_uuid(),'ar','contract',0,gen_random_uuid(),layout2);raise exception 'Cross language branch provenance';exception when invalid_parameter_value then null;end;
  begin perform public.palma_letterhead_named_save(w,t,'he','contract',2,gen_random_uuid(),jsonb_set(layout2,'{header,rows,0,profile,branch}',to_jsonb(gen_random_uuid())));raise exception 'Wrong branch provenance';exception when invalid_parameter_value then null;end;
  perform public.palma_branch_profile_save(w,b,'he',1,gen_random_uuid(),jsonb_set(contacts,'{0,text}','"New branch name"'));
  if public.palma_letterhead_named_read(w,t,2)->>'digest' is distinct from h or public.palma_branch_profile_read(w,b,'he',1)#>>'{contacts,0,text}' is distinct from 'Synthetic office' then raise exception 'Branch history changed';end if;
  if public.palma_branch_profile_save(w,b,'he',1,gen_random_uuid(),contacts)->>'status' is distinct from 'conflict' then raise exception 'Branch profile stale';end if;
 end;
 begin perform public.palma_letterhead_lifecycle(w,t,0,gen_random_uuid(),true);raise exception 'Scoped default archive';exception when invalid_parameter_value then null;end;
 perform public.palma_letterhead_scope_default(w,'branch',b,'he','contract',null,1,gen_random_uuid());
 if public.palma_letterhead_scoped_select(w,'branch',b,'he','contract','auto',null,null)->>'template' is distinct from g::text then raise exception 'Cleared default revived';end if;
 begin perform public.palma_letterhead_scope_default(w,'branch',b,'ar','contract',t,0,gen_random_uuid());raise exception 'Wrong language default';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$declare w uuid:=(select v from ft where k='w');b uuid:=(select v from ft where k='branch');e uuid:=(select v from ft where k='entity');begin
 if jsonb_array_length(public.palma_office_branches(w))<>1 then raise exception 'Member branch read';end if;
 if public.palma_branch_profile_read(w,b,'he',null)->>'revision' is distinct from '2' then raise exception 'Member profile read';end if;
 begin perform public.palma_branch_profile_save(w,b,'he',2,gen_random_uuid(),'[]');raise exception 'Staff profile write';exception when insufficient_privilege then null;end;
 begin perform public.palma_branch_profile_read((select v from ft where k='other'),b,'he',null);raise exception 'Cross workspace profile';exception when insufficient_privilege then null;end;
 begin perform public.palma_letterhead_context_select(w,b,e,'he','contract','none',null,null);raise exception 'Combined unauthorized entity';exception when insufficient_privilege then null;end;
 begin perform public.palma_letterhead_scope_defaults(w,'entity',e);raise exception 'Finance scope leak';exception when insufficient_privilege then null;end;
 begin perform public.palma_letterhead_scoped_select(w,'entity',e,'he','contract','auto',null,null);raise exception 'Finance selection leak';exception when insufficient_privilege then null;end;
 begin perform public.palma_letterhead_scope_default(w,'branch',b,'he','contract',null,2,gen_random_uuid());raise exception 'Staff default';exception when insufficient_privilege then null;end;
 begin perform public.palma_office_branches((select v from ft where k='other'));raise exception 'Cross workspace';exception when insufficient_privilege then null;end;
end$$;
reset role;
update palma_private.finance_terms_grants set active=false where entity_id=(select v from ft where k='entity');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');e uuid:=(select v from ft where k='entity');begin
 begin perform public.palma_letterhead_scope_defaults(w,'entity',e);raise exception 'Owner inherited revoked finance access';exception when insufficient_privilege then null;end;
 begin perform public.palma_letterhead_scope_default(w,'entity',e,'he','contract',null,4,gen_random_uuid());raise exception 'Owner revoked write';exception when insufficient_privilege then null;end;
end$$;
rollback;
