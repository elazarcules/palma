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
do $$begin
 if has_table_privilege('authenticated','palma_private.letterhead_lifecycle','INSERT') or has_function_privilege('anon','public.palma_letterhead_lifecycle(uuid,uuid,integer,uuid,boolean)','EXECUTE') then raise exception 'Direct lifecycle access';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');t uuid:=gen_random_uuid();g uuid:=gen_random_uuid();op uuid:=gen_random_uuid();cl uuid:=gen_random_uuid();l jsonb:=(select layout from fixture);r jsonb;h text;begin
 insert into ft values('template',t),('general',g);
 r:=public.palma_letterhead_named_save(w,t,'he','contract',0,gen_random_uuid(),l);h:=r->>'digest';
 perform public.palma_letterhead_named_save(w,g,'he','general',0,gen_random_uuid(),l);
 perform public.palma_letterhead_family_default(w,g,'he','general',0,gen_random_uuid());
 perform public.palma_letterhead_family_default(w,t,'he','contract',0,gen_random_uuid());
 begin perform public.palma_letterhead_lifecycle(w,t,0,gen_random_uuid(),true);raise exception 'Archived active default';exception when invalid_parameter_value then null;end;
 r:=public.palma_letterhead_family_default(w,null,'he','contract',1,cl);
 if r->>'revision' is distinct from '2' or public.palma_letterhead_family_default(w,null,'he','contract',1,cl)->>'replayed' is distinct from 'true' then raise exception 'Clear default replay';end if;
 if public.palma_letterhead_select(w,'he','contract','auto',null,null)->>'template' is distinct from g::text then raise exception 'Cleared default revived';end if;
 r:=public.palma_letterhead_lifecycle(w,t,0,op,true);
 if r->>'archived' is distinct from 'true' or public.palma_letterhead_lifecycle(w,t,0,op,true)->>'replayed' is distinct from 'true' then raise exception 'Archive replay';end if;
 begin perform public.palma_letterhead_lifecycle(w,t,0,op,false);raise exception 'Changed operation';exception when invalid_parameter_value then null;end;
 if public.palma_letterhead_select(w,'he','contract','named',t,1)->>'status' is distinct from 'missing' then raise exception 'Archived new selection';end if;
 if public.palma_letterhead_named_read(w,t,1)->>'digest' is distinct from h then raise exception 'Archive lost historical bytes';end if;
 if not exists(select 1 from jsonb_array_elements(public.palma_letterhead_library(w)->'templates') x where x->>'id'=t::text and x->>'archived'='true' and x->>'lifecycleRevision'='1') then raise exception 'Archive not listed';end if;
 begin perform public.palma_letterhead_named_save(w,t,'he','contract',1,gen_random_uuid(),l);raise exception 'Archived write';exception when insufficient_privilege then null;end;
 begin perform public.palma_letterhead_family_default(w,t,'he','contract',2,gen_random_uuid());raise exception 'Archived default';exception when insufficient_privilege then null;end;
 if public.palma_letterhead_lifecycle(w,t,0,gen_random_uuid(),false)->>'status' is distinct from 'conflict' then raise exception 'Stale lifecycle';end if;
 perform public.palma_letterhead_lifecycle(w,t,1,gen_random_uuid(),false);
 if public.palma_letterhead_select(w,'he','contract','named',t,1)->>'digest' is distinct from h then raise exception 'Restore lost template';end if;
 if public.palma_letterhead_select(w,'he','contract','auto',null,null)->>'template' is distinct from g::text then raise exception 'Restore silently reinstated default';end if;
 perform public.palma_letterhead_family_default(w,t,'he','contract',2,gen_random_uuid());
 if public.palma_letterhead_select(w,'he','contract','auto',null,null)->>'template' is distinct from t::text then raise exception 'Reassign after clear';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$declare w uuid:=(select v from ft where k='w');t uuid:=(select v from ft where k='template');begin
 begin perform public.palma_letterhead_lifecycle(w,t,2,gen_random_uuid(),true);raise exception 'Staff archive';exception when insufficient_privilege then null;end;
 begin perform public.palma_letterhead_family_default(w,null,'he','contract',3,gen_random_uuid());raise exception 'Staff clear';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 begin delete from palma_private.letterhead_lifecycle;raise exception 'Mutable lifecycle';exception when object_not_in_prerequisite_state then null;end;
end$$;
rollback;
