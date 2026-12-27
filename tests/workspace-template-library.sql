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
 if has_table_privilege('authenticated','palma_private.letterhead_named_versions','INSERT') or has_function_privilege('anon','public.palma_letterhead_select(uuid,text,text,text,uuid,integer)','EXECUTE') then raise exception 'Direct access';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();g uuid:=gen_random_uuid();l jsonb:=(select layout from fixture);op uuid:=gen_random_uuid();r jsonb;h text;begin
 insert into ft values('a',a),('b',b),('g',g);
 perform public.palma_letterhead_save(w,'he',0,gen_random_uuid(),l);
 r:=public.palma_letterhead_named_save(w,a,'he','contract',0,op,l);h:=r->>'digest';
 if r->>'revision' is distinct from '1' or public.palma_letterhead_named_save(w,a,'he','contract',0,op,l)->>'replayed' is distinct from 'true' then raise exception 'Save/replay';end if;
 perform public.palma_letterhead_named_save(w,b,'he','contract',0,gen_random_uuid(),jsonb_set(l,'{title}','"Second contract"'));
 perform public.palma_letterhead_named_save(w,g,'he','general',0,gen_random_uuid(),l);
 if jsonb_array_length(public.palma_letterhead_library(w)->'templates')<>3 then raise exception 'Multiple variants';end if;
 perform public.palma_letterhead_family_default(w,g,'he','general',0,gen_random_uuid());
 perform public.palma_letterhead_family_default(w,a,'he','contract',0,gen_random_uuid());
 if public.palma_letterhead_select(w,'he','contract','auto',null,null)->>'template' is distinct from a::text then raise exception 'Family precedence';end if;
 if public.palma_letterhead_select(w,'he','report','auto',null,null)->>'template' is distinct from g::text then raise exception 'General fallback';end if;
 if public.palma_letterhead_select(w,'en','contract','auto',null,null)->>'status' is distinct from 'missing' then raise exception 'Wrong language fallback';end if;
 if public.palma_letterhead_select(w,'he','contract','named',b,null)->>'template' is distinct from b::text then raise exception 'Explicit override';end if;
 if public.palma_letterhead_select(w,'ar','contract','named',b,null)->>'status' is distinct from 'missing' then raise exception 'Wrong explicit language';end if;
 if public.palma_letterhead_select(w,'he','contract','none',null,null)->>'status' is distinct from 'none' then raise exception 'Explicit none';end if;
 if public.palma_letterhead_select(w,'he','contract','legacy',null,1)->>'kind' is distinct from 'legacy' then raise exception 'Legacy preserved';end if;
 if public.palma_letterhead_select(w,'he','contract','named',b,99)->>'status' is distinct from 'missing' then raise exception 'Wrong historical fallback';end if;
 perform public.palma_letterhead_named_save(w,a,'he','contract',1,gen_random_uuid(),jsonb_set(l,'{title}','"New revision"'));
 if public.palma_letterhead_named_read(w,a,1)->>'digest' is distinct from h then raise exception 'History changed';end if;
 if public.palma_letterhead_named_save(w,a,'he','contract',1,gen_random_uuid(),l)->>'status' is distinct from 'conflict' then raise exception 'Stale revision';end if;
 begin perform public.palma_letterhead_named_save(w,a,'en','contract',2,gen_random_uuid(),l);raise exception 'Language mutation';exception when invalid_parameter_value then null;end;
 begin perform public.palma_letterhead_family_default(w,b,'en','contract',0,gen_random_uuid());raise exception 'Wrong language default';exception when insufficient_privilege then null;end;
 perform public.palma_letterhead_family_default(w,b,'he','contract',1,gen_random_uuid());
 if public.palma_letterhead_select(w,'he','contract','auto',null,null)->>'template' is distinct from b::text then raise exception 'Default replacement';end if;
 if public.palma_letterhead_family_default(w,a,'he','contract',1,gen_random_uuid())->>'status' is distinct from 'conflict' then raise exception 'Stale default';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$declare w uuid:=(select v from ft where k='w');a uuid:=(select v from ft where k='a');begin
 if public.palma_letterhead_library(w)->>'canManage' is distinct from 'false' or public.palma_letterhead_named_read(w,a,1)->>'status' is distinct from 'saved' then raise exception 'Member read';end if;
 begin perform public.palma_letterhead_named_save(w,a,'he','contract',2,gen_random_uuid(),(select layout from fixture));raise exception 'Staff write';exception when insufficient_privilege then null;end;
 begin perform public.palma_letterhead_family_default(w,a,'he','contract',2,gen_random_uuid());raise exception 'Staff default';exception when insufficient_privilege then null;end;
 begin perform public.palma_letterhead_library((select v from ft where k='other'));raise exception 'Cross workspace';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 begin delete from palma_private.letterhead_named_versions;raise exception 'Mutable history';exception when object_not_in_prerequisite_state then null;end;
end$$;
rollback;
