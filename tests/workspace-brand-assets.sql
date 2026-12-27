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
create temp table img(data text,digest text);
grant select on img to authenticated,service_role;
grant select on ft to service_role;
insert into img values('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGPkSon6z8DAwAAACjUByYsPAFAAAAAASUVORK5CYII=','f1f9bca8094c7b0513d34574bd765501b5ff7a116e08c2c4159bf2b3738e3134');
do $$begin
 if has_table_privilege('authenticated','palma_private.brand_assets','SELECT') or has_function_privilege('authenticated','public.palma_brand_worker_read(uuid,uuid)','EXECUTE') or has_function_privilege('anon','public.palma_brand_read(uuid,uuid,text)','EXECUTE') then raise exception 'Raw access';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');r jsonb;a uuid;h text:=(select digest from img);begin
 r:=public.palma_brand_stage(w,(select v from ft where k='op'),'Synthetic logo',(select data from img));a:=(r->>'id')::uuid;
 insert into ft values('asset',a);
 if r->>'state' is distinct from 'pending' or public.palma_brand_stage(w,(select v from ft where k='op'),'Synthetic logo',(select data from img))->>'replayed' is distinct from 'true' then raise exception 'Stage/replay';end if;
 begin perform public.palma_brand_read(w,a,h);raise exception 'Raw preview';exception when insufficient_privilege then null;end;
 begin perform public.palma_brand_publish(w,a,h);raise exception 'Unnormalized publish';exception when insufficient_privilege then null;end;
end$$;
reset role;
set local role service_role;
do $$declare w uuid:=(select v from ft where k='w');a uuid:=(select v from ft where k='asset');h text:=(select digest from img);begin
 if public.palma_brand_worker_read(w,a)->>'sourceDigest' is distinct from h then raise exception 'Worker source';end if;
 if public.palma_brand_worker_finish(w,a,repeat('0',64),(select data from img),2,1) is distinct from false then raise exception 'Wrong source accepted';end if;
 if public.palma_brand_worker_finish(w,a,h,(select data from img),2,1) is distinct from true then raise exception 'Worker result';end if;
 if public.palma_brand_worker_read(w,a) is not null then raise exception 'Raw retained';end if;
end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$declare w uuid:=(select v from ft where k='w');a uuid:=(select v from ft where k='asset');h text:=(select digest from img);begin
 if jsonb_array_length(public.palma_brand_catalog(w))<>0 then raise exception 'Unpublished leaked';end if;
 begin perform public.palma_brand_read(w,a,h);raise exception 'Unpublished bytes';exception when insufficient_privilege then null;end;
 begin perform public.palma_brand_publish(w,a,h);raise exception 'Staff publish';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000091","session_id":"90000000-0000-0000-0000-000000000091"}',true);
do $$declare w uuid:=(select v from ft where k='w');a uuid:=(select v from ft where k='asset');h text:=(select digest from img);l jsonb;r jsonb;begin
 l:=(select layout from fixture)||jsonb_build_object('logos',jsonb_build_object('header',jsonb_build_object('asset',a,'digest',h,'widthMm',40,'align','start','position','before'),'footer',null));
 begin perform public.palma_letterhead_save(w,'he',0,gen_random_uuid(),l);raise exception 'Unpublished binding';exception when insufficient_privilege then null;end;
 if public.palma_brand_read(w,a,h)->>'png' is distinct from (select data from img) then raise exception 'Normalized owner preview';end if;
 perform public.palma_brand_publish(w,a,h);
 if public.palma_brand_publish(w,a,h)->>'replayed' is distinct from 'true' then raise exception 'Publish replay';end if;
 begin perform public.palma_brand_discard(w,a);raise exception 'Published discard';exception when insufficient_privilege then null;end;
 if public.palma_brand_discard(w,(public.palma_brand_stage(w,gen_random_uuid(),'Discard fixture',(select data from img))->>'id')::uuid)->>'state' is distinct from 'rejected' then raise exception 'Discard failed';end if;
 r:=public.palma_letterhead_save(w,'he',0,gen_random_uuid(),l);
 if r#>>'{layout,logos,header,digest}' is distinct from h then raise exception 'Binding';end if;
 begin perform public.palma_letterhead_save(w,'he',1,gen_random_uuid(),jsonb_set(l,'{logos,header,digest}',to_jsonb(repeat('0',64))));raise exception 'Forged digest';exception when insufficient_privilege then null;end;
 perform public.palma_letterhead_save(w,'he',1,gen_random_uuid(),l-'logos');
 if public.palma_letterhead_resolve(w,'he',1)#>>'{layout,logos,header,digest}' is distinct from h then raise exception 'History changed';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000092","session_id":"90000000-0000-0000-0000-000000000092"}',true);
do $$declare w uuid:=(select v from ft where k='w');a uuid:=(select v from ft where k='asset');h text:=(select digest from img);begin
 if public.palma_brand_read(w,a,h)->>'png' is distinct from (select data from img) then raise exception 'Published read';end if;
 begin perform public.palma_brand_read((select v from ft where k='other'),a,h);raise exception 'Cross workspace';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 if exists(select 1 from palma_private.brand_assets where state='rejected' and (raw is not null or normalized is not null)) then raise exception 'Discard retained data';end if;
 begin delete from palma_private.brand_assets where state='published';raise exception 'Published deletion';exception when object_not_in_prerequisite_state then null;end;
end$$;
rollback;
