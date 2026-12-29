\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('10000000-0000-0000-0000-000000000031','calendar-a@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000032','calendar-b@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000031',now(),now()),
 ('90000000-0000-0000-0000-000000000032','10000000-0000-0000-0000-000000000032',now(),now());
create temp table fixture(k text primary key,v uuid);
grant select,insert on fixture to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000031',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000031","session_id":"90000000-0000-0000-0000-000000000031"}',true);
insert into fixture values('w',public.palma_create_workspace('Calendar fixture','firm'));
do $$
declare w uuid:=(select v from fixture where k='w'); s timestamptz:='2027-02-01 10:00+00'; e timestamptz:='2027-02-01 11:00+00'; snap jsonb; res jsonb; r uuid:=gen_random_uuid(); i uuid;
begin
 snap:=public.palma_calendar_preview(w,s,e,0,10);
 if snap->>'count'<>'0' then raise exception 'unexpected conflict';end if;
 res:=public.palma_calendar_record(w,'Synthetic event',s,e,0,10,r,snap->>'revision',false);
 if res->>'status'<>'created' then raise exception 'record failed';end if;
 i:=(res->>'id')::uuid;insert into fixture values('event',i);
 if public.palma_calendar_record(w,'Synthetic event',s,e,0,10,r,snap->>'revision',false)->>'status'<>'existing' then raise exception 'retry not idempotent';end if;
 if public.palma_calendar_record(w,'Other',s,e,0,10,gen_random_uuid(),snap->>'revision',false)->>'status'<>'stale' then raise exception 'stale preview accepted';end if;
 snap:=public.palma_calendar_preview(w,e,e+interval '1 hour',0,0);
 if snap->>'count'<>'1' then raise exception 'buffer conflict missed';end if;
 if public.palma_calendar_record(w,'Other',e,e+interval '1 hour',0,0,gen_random_uuid(),snap->>'revision',false)->>'status'<>'conflict' then raise exception 'unacknowledged overlap';end if;
 if public.palma_calendar_preview(w,e+interval '10 minutes',e+interval '1 hour',0,0)->>'count'<>'0' then raise exception 'touching endpoints';end if;
 if jsonb_array_length(public.palma_calendar_list(w,s-interval '1 hour',e+interval '1 hour')->'items')<>1 then raise exception 'list failed';end if;
 begin perform 1 from palma_private.calendar_events;raise exception 'direct calendar read';exception when insufficient_privilege then null;end;
 begin perform public.palma_calendar_preview(w,e,s,0,0);raise exception 'invalid range accepted';exception when invalid_parameter_value then null;end;
 begin perform public.palma_calendar_record(w,'Changed',s,e,0,10,r,snap->>'revision',false);raise exception 'changed retry accepted';exception when invalid_parameter_value then null;end;
end $$;
reset role;
insert into public.memberships(workspace_id,user_id,role) values((select v from fixture where k='w'),'10000000-0000-0000-0000-000000000032','admin');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000032',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000032","session_id":"90000000-0000-0000-0000-000000000032"}',true);
do $$ declare w uuid:=(select v from fixture where k='w');s timestamptz:='2027-02-01 10:00+00';e timestamptz:='2027-02-01 11:00+00';begin
 if jsonb_array_length(public.palma_calendar_list(w,s,e)->'items')<>0 or public.palma_calendar_preview(w,s,e,0,0)->>'count'<>'0' then raise exception 'same workspace privacy leak';end if;
 begin perform public.palma_calendar_cancel(w,(select v from fixture where k='event'));raise exception 'other actor cancellation';exception when insufficient_privilege then null;end;
 begin perform public.palma_calendar_adjust_preview(w,(select v from fixture where k='event'),'move',s+interval '1 hour',e+interval '1 hour');raise exception 'other actor adjustment';exception when insufficient_privilege then null;end;
 begin perform 1 from palma_private.calendar_adjust_receipts;raise exception 'direct receipt read';exception when insufficient_privilege then null;end;
end $$;
reset role;
update public.memberships set active=false where workspace_id=(select v from fixture where k='w') and user_id='10000000-0000-0000-0000-000000000032';
set local role authenticated;
do $$ begin
 begin perform public.palma_calendar_preview((select v from fixture where k='w'),'2027-02-01 10:00+00','2027-02-01 11:00+00',0,0);raise exception 'revoked member accepted';exception when insufficient_privilege then null;end;
end $$;
rollback;
