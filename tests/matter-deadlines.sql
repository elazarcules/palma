\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('10000000-0000-0000-0000-000000000021','deadline-a@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000022','deadline-b@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000021','10000000-0000-0000-0000-000000000021',now(),now()),
 ('90000000-0000-0000-0000-000000000022','10000000-0000-0000-0000-000000000022',now(),now());
create temp table fixture(k text primary key,v uuid);
grant select,insert on fixture to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000021',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000021","session_id":"90000000-0000-0000-0000-000000000021"}',true);
insert into fixture values('w',public.palma_create_workspace('Deadline fixture','firm'));
insert into fixture values('m',public.palma_create_matter((select v from fixture where k='w'),'Synthetic matter'));
insert into fixture values('other',public.palma_create_matter((select v from fixture where k='w'),'Other matter'));
insert into fixture values('d',public.palma_record_deadline((select v from fixture where k='w'),(select v from fixture where k='m'),'Response',date '2027-01-10','Synthetic decision § 2','aa000000-0000-4000-8000-000000000021'));
do $$
declare w uuid:=(select v from fixture where k='w');m uuid:=(select v from fixture where k='m');d uuid:=(select v from fixture where k='d');
begin
 if public.palma_record_deadline(w,m,'Response',date '2027-01-10','Synthetic decision § 2','aa000000-0000-4000-8000-000000000021')<>d then raise exception 'duplicate';end if;
 if (select count(*) from public.palma_list_deadlines(w,m))<>1 then raise exception 'count';end if;
 if exists(select 1 from public.palma_list_deadlines(w,m) where verified_at is not null) then raise exception 'premature verification';end if;
 begin perform public.palma_record_deadline(w,m,'Response',date '2027-01-11','Synthetic decision § 2','aa000000-0000-4000-8000-000000000021');raise exception 'changed replay accepted';exception when invalid_parameter_value then null;end;
 begin perform public.palma_record_deadline(w,m,'Response',date '2027-01-10','',gen_random_uuid());raise exception 'missing source accepted';exception when invalid_parameter_value then null;end;
 begin perform public.palma_verify_deadline(w,(select v from fixture where k='other'),d);raise exception 'wrong matter verified';exception when insufficient_privilege then null;end;
 if not public.palma_verify_deadline(w,m,d) then raise exception 'verify failed';end if;
 if public.palma_verify_deadline(w,m,d) then raise exception 'verification repeated';end if;
 if not exists(select 1 from public.palma_list_deadlines(w,m) where verified_at is not null and due_date=date '2027-01-10') then raise exception 'verification or original date lost';end if;
 begin perform 1 from palma_private.matter_deadlines;raise exception 'direct read allowed';exception when insufficient_privilege then null;end;
 begin update palma_private.matter_deadlines set due_date=date '2027-02-01';raise exception 'direct update allowed';exception when insufficient_privilege then null;end;
 -- 52 additional entries; cursor must preserve ties and not repeat the first page.
 for i in 1..52 loop perform public.palma_record_deadline(w,m,'Fixture '||i,date '2027-01-10','Synthetic source',gen_random_uuid());end loop;
 if (select count(*) from public.palma_list_deadlines(w,m))<>51 then raise exception 'page bound';end if;
 if (select count(*) from public.palma_list_deadlines(w,m,date '2027-01-10',(select id from public.palma_list_deadlines(w,m) order by due_date,id offset 49 limit 1)))<>3 then raise exception 'cursor ties lost';end if;
end $$;
reset role;
insert into public.memberships(workspace_id,user_id,role) values((select v from fixture where k='w'),'10000000-0000-0000-0000-000000000022','admin');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000022',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000022","session_id":"90000000-0000-0000-0000-000000000022"}',true);
do $$ begin
 begin perform 1 from public.palma_list_deadlines((select v from fixture where k='w'),(select v from fixture where k='m'));raise exception 'nonparticipant read';exception when insufficient_privilege then null;end;
 begin perform public.palma_verify_deadline((select v from fixture where k='w'),(select v from fixture where k='m'),(select v from fixture where k='d'));raise exception 'nonparticipant verify';exception when insufficient_privilege then null;end;
end $$;
reset role;
insert into palma_private.matter_denials(workspace_id,matter_id,user_id) values((select v from fixture where k='w'),(select v from fixture where k='m'),'10000000-0000-0000-0000-000000000021');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000021',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000021","session_id":"90000000-0000-0000-0000-000000000021"}',true);
do $$ begin
 begin perform 1 from public.palma_list_deadlines((select v from fixture where k='w'),(select v from fixture where k='m'));raise exception 'denial bypass';exception when insufficient_privilege then null;end;
 begin perform public.palma_record_deadline((select v from fixture where k='w'),(select v from fixture where k='m'),'Response',date '2027-01-10','Synthetic decision § 2','aa000000-0000-4000-8000-000000000021');raise exception 'replay denial bypass';exception when insufficient_privilege then null;end;
end $$;
rollback;
