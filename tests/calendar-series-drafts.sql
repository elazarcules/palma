\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('10000000-0000-0000-0000-000000000061','series-a@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000062','series-b@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000061','10000000-0000-0000-0000-000000000061',now(),now()),
 ('90000000-0000-0000-0000-000000000062','10000000-0000-0000-0000-000000000062',now(),now());
create temp table fixture(k text primary key,v uuid);
grant select,insert on fixture to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000061',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000061","session_id":"90000000-0000-0000-0000-000000000061"}',true);
insert into fixture values('w',public.palma_create_workspace('Series fixture','firm')),('series',gen_random_uuid()),('op',gen_random_uuid());
do $$
declare w uuid:=(select v from fixture where k='w');i uuid:=(select v from fixture where k='series');op uuid:=(select v from fixture where k='op');
 p jsonb:='{"title":"Synthetic series","startDate":"2027-02-03","untilDate":"2027-02-24","time":"09:30","durationMinutes":60,"frequency":"weekly","interval":2,"fold":"review","count":3,"weekdays":[1,3],"before":5,"after":10,"overrides":{}}';
 q jsonb;v jsonb;
begin
 v:=public.palma_calendar_series_draft_save(w,i,op,0,p);
 if v->>'status'<>'saved' or v->>'revision'<>'1' or v->>'publishable'<>'false' then raise exception 'save failed';end if;
 v:=public.palma_calendar_series_draft_read(w,i);
 if v->'nominalDates'<>'["2027-02-03","2027-02-15","2027-02-17"]'::jsonb then raise exception 'nominal dates incorrect';end if;
 q:=jsonb_set(p,'{overrides}','{"2027-02-15":{"kind":"reschedule","date":"2027-02-16","time":"10:00","durationMinutes":90,"fold":"review"},"2027-02-17":{"kind":"cancel"}}');
 if public.palma_calendar_series_draft_save(w,i,gen_random_uuid(),1,q)->>'revision'<>'2' then raise exception 'override save failed';end if;
 if public.palma_calendar_series_draft_read(w,i,1)->'payload'<>p or public.palma_calendar_series_draft_read(w,i)->'payload'<>q then raise exception 'history changed';end if;
 if public.palma_calendar_series_draft_read(w,i)->'nominalDates'<>v->'nominalDates' then raise exception 'nominal identity changed';end if;
 if public.palma_calendar_series_draft_save(w,i,op,0,p)->>'replayed'<>'true' then raise exception 'exact replay failed';end if;
 if public.palma_calendar_series_draft_save(w,i,gen_random_uuid(),1,p)->>'status'<>'stale' then raise exception 'stale write accepted';end if;
 begin perform public.palma_calendar_series_draft_save(w,i,op,0,q);raise exception 'substituted retry accepted';exception when invalid_parameter_value then null;end;
 begin perform public.palma_calendar_series_draft_save(w,i,gen_random_uuid(),2,jsonb_set(q,'{weekdays}','[3]'));raise exception 'orphan exception accepted';exception when invalid_parameter_value then null;end;
 begin perform public.palma_calendar_series_draft_save(w,i,gen_random_uuid(),2,jsonb_set(p,'{startDate}','"2027-02-30"'));raise exception 'invalid civil date accepted';exception when invalid_parameter_value then null;end;
 begin perform public.palma_calendar_series_draft_save(w,i,gen_random_uuid(),2,jsonb_set(p,'{durationMinutes}','9'));raise exception 'invalid duration accepted';exception when invalid_parameter_value then null;end;
 begin perform 1 from palma_private.calendar_series_versions;raise exception 'private history readable';exception when insufficient_privilege then null;end;
 if jsonb_array_length(public.palma_calendar_list(w,'2027-02-01 00:00+00','2027-02-28 00:00+00')->'items')<>0 then raise exception 'draft leaked into calendar';end if;
end $$;
reset role;
do $$ begin
 begin update palma_private.calendar_series_versions set payload='{}';raise exception 'immutable history modified';exception when invalid_parameter_value then null;end;
end $$;
insert into public.memberships(workspace_id,user_id,role) values((select v from fixture where k='w'),'10000000-0000-0000-0000-000000000062','admin');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000062',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000062","session_id":"90000000-0000-0000-0000-000000000062"}',true);
do $$ begin
 begin perform public.palma_calendar_series_draft_read((select v from fixture where k='w'),(select v from fixture where k='series'));raise exception 'other owner history readable';exception when insufficient_privilege then null;end;
end $$;
reset role;
update public.memberships set active=false where workspace_id=(select v from fixture where k='w') and user_id='10000000-0000-0000-0000-000000000061';
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000061',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000061","session_id":"90000000-0000-0000-0000-000000000061"}',true);
do $$ begin
 begin perform public.palma_calendar_series_draft_read((select v from fixture where k='w'),(select v from fixture where k='series'));raise exception 'revoked owner accepted';exception when insufficient_privilege then null;end;
end $$;
rollback;
