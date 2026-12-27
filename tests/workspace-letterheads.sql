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
 if has_table_privilege('authenticated','palma_private.letterhead_versions','SELECT') or has_table_privilege('service_role','palma_private.letterhead_defaults','INSERT') or has_function_privilege('anon','public.palma_letterhead_catalog(uuid)','EXECUTE') then raise exception 'Unexpected direct grants';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');l jsonb:=(select layout from fixture);r jsonb;d jsonb;op uuid:=(select v from ft where k='op');begin
 if public.palma_letterhead_catalog(w)->>'canManage' is distinct from 'true' or public.palma_letterhead_resolve(w,null,null)->>'language' is distinct from 'he' then raise exception 'Initial policy';end if;
 begin perform public.palma_letterhead_default(w,'en',0,gen_random_uuid());raise exception 'Missing template default';exception when invalid_parameter_value then null;end;
 begin perform public.palma_letterhead_save(w,'he',0,gen_random_uuid(),jsonb_set(l,'{header,style,color}','"url(https://example.invalid)"'));raise exception 'Unsafe style';exception when invalid_parameter_value then null;end;
 begin perform public.palma_letterhead_save(w,'he',0,gen_random_uuid(),jsonb_set(l,'{header,rows,0,field}','"secret"'));raise exception 'Unknown field';exception when invalid_parameter_value then null;end;
 begin perform public.palma_letterhead_save(w,'he',0,gen_random_uuid(),jsonb_set(l,'{footer,rows,0,text}','"incorrect"'));raise exception 'Invalid token';exception when invalid_parameter_value then null;end;
 r:=public.palma_letterhead_save(w,'he',0,op,l);
 if r->>'revision' is distinct from '1' or r#>>'{layout,header,rows,1,text}' is distinct from '000-000' then raise exception 'Save';end if;
 if public.palma_letterhead_save(w,'he',0,op,l)->>'replayed' is distinct from 'true' then raise exception 'Retry';end if;
 begin perform public.palma_letterhead_save(w,'he',0,op,jsonb_set(l,'{title}','"Changed"'));raise exception 'Changed retry';exception when invalid_parameter_value then null;end;
 d:=public.palma_letterhead_save(w,'he',1,gen_random_uuid(),jsonb_set(l,'{title}','"Revised"'));
 if d->>'revision' is distinct from '2' or public.palma_letterhead_resolve(w,'he',1)->>'digest' is distinct from r->>'digest' then raise exception 'History';end if;
 if public.palma_letterhead_save(w,'he',1,gen_random_uuid(),l)->>'status' is distinct from 'conflict' then raise exception 'Stale';end if;
 perform public.palma_letterhead_save(w,'en',0,gen_random_uuid(),jsonb_set(l,'{header,style,direction}','"ltr"'));
 perform public.palma_letterhead_save(w,'ar',0,gen_random_uuid(),l);
 d:=public.palma_letterhead_default(w,'en',0,(select v from ft where k='default'));
 if d->>'status' is distinct from 'saved' or public.palma_letterhead_resolve(w,null,null)->>'language' is distinct from 'en' or public.palma_letterhead_resolve(w,'ar',null)->>'language' is distinct from 'ar' then raise exception 'Language override';end if;
 if public.palma_letterhead_default(w,'en',0,(select v from ft where k='default'))->>'replayed' is distinct from 'true' then raise exception 'Default retry';end if;
 if public.palma_letterhead_default(w,'ar',0,gen_random_uuid())->>'status' is distinct from 'conflict' then raise exception 'Default conflict';end if;
 if public.palma_letterhead_resolve(w,'en',999)->>'status' is distinct from 'missing' then raise exception 'Missing historical version silently substituted';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$declare w uuid:=(select v from ft where k='w');begin
 if public.palma_letterhead_catalog(w)->>'canManage' is distinct from 'false' or public.palma_letterhead_resolve(w,null,null)->>'language' is distinct from 'en' then raise exception 'Reader policy';end if;
 begin perform public.palma_letterhead_save(w,'he',2,gen_random_uuid(),(select layout from fixture));raise exception 'Staff write';exception when insufficient_privilege then null;end;
 begin perform public.palma_letterhead_default(w,'he',1,gen_random_uuid());raise exception 'Staff default';exception when insufficient_privilege then null;end;
 begin perform public.palma_letterhead_catalog((select v from ft where k='other'));raise exception 'Cross workspace';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 begin delete from palma_private.letterhead_versions;raise exception 'Mutable letterhead';exception when object_not_in_prerequisite_state then null;end;
end$$;
update public.memberships set active=false where workspace_id=(select v from ft where k='w') and user_id='10000000-0000-0000-0000-000000000092';
set local role authenticated;
do $$begin
 begin perform public.palma_letterhead_resolve((select v from ft where k='w'),null,null);raise exception 'Revoked read';exception when insufficient_privilege then null;end;
end$$;
rollback;
