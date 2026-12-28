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
 if has_table_privilege('authenticated','palma_private.office_profile_versions','SELECT') or has_function_privilege('anon','public.palma_office_profile_read(uuid,text,integer)','EXECUTE') then raise exception 'Direct access';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');i uuid:=gen_random_uuid();t uuid:=gen_random_uuid();op uuid:=gen_random_uuid();c jsonb;l jsonb;r jsonb;h text;begin
 insert into ft values('contact',i),('named',t);
 c:=jsonb_build_array(jsonb_build_object('id',i,'field','office-name','text','Synthetic office'));
 if public.palma_office_profile_read(w,'he',null)->>'revision' is distinct from '0' then raise exception 'Initial profile';end if;
 r:=public.palma_office_profile_save(w,'he',0,op,c);
 if r->>'revision' is distinct from '1' or public.palma_office_profile_save(w,'he',0,op,c)->>'replayed' is distinct from 'true' then raise exception 'Save/replay';end if;
 begin perform public.palma_office_profile_save(w,'he',1,gen_random_uuid(),c||c);raise exception 'Duplicate ID';exception when invalid_parameter_value then null;end;
 begin perform public.palma_office_profile_save(w,'he',1,gen_random_uuid(),jsonb_set(c,'{0,field}','"page-number"'));raise exception 'Page token accepted';exception when invalid_parameter_value then null;end;
 l:=jsonb_set((select layout from fixture),'{header,rows,0,profile}',jsonb_build_object('id',i,'revision',1));
 r:=public.palma_letterhead_named_save(w,t,'he','contract',0,gen_random_uuid(),l);h:=r->>'digest';
 perform public.palma_letterhead_save(w,'he',0,gen_random_uuid(),l);
 begin perform public.palma_letterhead_named_save(w,gen_random_uuid(),'en','contract',0,gen_random_uuid(),l);raise exception 'Cross language binding';exception when invalid_parameter_value then null;end;
 begin perform public.palma_letterhead_save(w,'he',1,gen_random_uuid(),jsonb_set(l,'{header,rows,0,text}','"Forged"'));raise exception 'Forged provenance';exception when invalid_parameter_value then null;end;
 perform public.palma_office_profile_save(w,'he',1,gen_random_uuid(),jsonb_set(c,'{0,text}','"Updated office"'));
 if public.palma_office_profile_save(w,'he',1,gen_random_uuid(),c)->>'status' is distinct from 'conflict' then raise exception 'Stale profile';end if;
 if public.palma_letterhead_named_read(w,t,1)->>'digest' is distinct from h or public.palma_letterhead_resolve(w,'he',1)#>>'{layout,header,rows,0,text}' is distinct from 'Synthetic office' then raise exception 'Historical mutation';end if;
 l:=jsonb_set(jsonb_set(l,'{header,rows,0,text}','"Updated office"'),'{header,rows,0,profile,revision}','2');
 r:=public.palma_letterhead_named_save(w,t,'he','contract',1,gen_random_uuid(),l);
 if r#>>'{layout,header,rows,0,text}' is distinct from 'Updated office' then raise exception 'Explicit update';end if;
 l:=jsonb_set(l,'{header,rows,0}',(l#>'{header,rows,0}')-'profile');
 l:=jsonb_set(l,'{header,rows,0,text}','"Custom office"');
 perform public.palma_letterhead_named_save(w,t,'he','contract',2,gen_random_uuid(),l);
 if public.palma_letterhead_named_read(w,t,3)#>>'{layout,header,rows,0,text}' is distinct from 'Custom office' then raise exception 'Override';end if;
 perform public.palma_office_profile_save(w,'he',2,gen_random_uuid(),'[]');
 if public.palma_office_profile_read(w,'he',1)#>>'{contacts,0,text}' is distinct from 'Synthetic office' then raise exception 'Profile history';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$declare w uuid:=(select v from ft where k='w');begin
 if public.palma_office_profile_read(w,'he',null)->>'revision' is distinct from '3' then raise exception 'Member read';end if;
 begin perform public.palma_office_profile_save(w,'he',3,gen_random_uuid(),'[]');raise exception 'Staff write';exception when insufficient_privilege then null;end;
 begin perform public.palma_office_profile_read((select v from ft where k='other'),'he',null);raise exception 'Cross workspace';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 begin delete from palma_private.office_profile_versions;raise exception 'Mutable profile';exception when object_not_in_prerequisite_state then null;end;
end$$;
rollback;
