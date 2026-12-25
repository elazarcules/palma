\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('10000000-0000-0000-0000-000000000071','worktime-a@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000072','worktime-b@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000071','10000000-0000-0000-0000-000000000071',now(),now()),
 ('90000000-0000-0000-0000-000000000072','10000000-0000-0000-0000-000000000072',now(),now());
create temp table wtfixture(k text primary key,v uuid);
grant select,insert on wtfixture to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000071',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000071","session_id":"90000000-0000-0000-0000-000000000071"}',true);
insert into wtfixture values('w',public.palma_create_workspace('Worktime fixture','firm')),('other',public.palma_create_workspace('Other fixture','firm'));
do $$
declare w uuid:=(select v from wtfixture where k='w'); other uuid:=(select v from wtfixture where k='other'); req uuid:=gen_random_uuid(); r jsonb; s jsonb; legacy_id uuid;
begin
 r:=public.palma_worktime_command(w,'activity','start',0,req);
 if r->>'status'<>'applied' or r->>'revision'<>'1' then raise exception 'start failed %',r;end if;
 s:=public.palma_time_snapshot(w);if s->>'state'<>'blocked' or s ? 'session' then raise exception 'legacy projection leaked or allowed second activity';end if;
 r:=public.palma_time_command(other,null,gen_random_uuid(),'start',0);if r->>'status'<>'conflict' then raise exception 'legacy start bypassed worktime';end if;
 r:=public.palma_worktime_command(w,'activity','start',0,req);
 if r->>'replayed'<>'true' then raise exception 'retry failed';end if;
 begin perform public.palma_worktime_command(w,'activity','pause',0,req);raise exception 'request mismatch accepted';exception when invalid_parameter_value then null;end;
 r:=public.palma_worktime_command(other,'activity','start',0,gen_random_uuid());
 if r->>'status'<>'other_activity' then raise exception 'cross-workspace double start accepted';end if;
 r:=public.palma_worktime_command(w,'activity','pause',0,gen_random_uuid());
 if r->>'status'<>'stale' then raise exception 'stale command accepted';end if;
 r:=public.palma_worktime_command(w,'attendance','start',0,gen_random_uuid());
 if r->>'status'<>'applied' then raise exception 'attendance not independent';end if;
 r:=public.palma_worktime_command(w,'attendance','stop',1,gen_random_uuid());
 if r->>'status'<>'applied' then raise exception 'attendance stop failed';end if;
 s:=public.palma_worktime_state(w);
 if s#>>'{activity,state}'<>'running' or s#>>'{attendance,state}'<>'idle' then raise exception 'attendance changed activity';end if;
 perform pg_sleep(0.02);
 r:=public.palma_worktime_command(w,'activity','pause',1,gen_random_uuid());
 if r->>'status'<>'applied' then raise exception 'pause failed';end if;
 s:=public.palma_worktime_state(w);
 if (s#>>'{activity,elapsed_us}')::bigint<=0 or s#>>'{activity,state}'<>'paused' then raise exception 'duration missing';end if;
 r:=public.palma_worktime_command(w,'activity','resume',2,gen_random_uuid());
 if r->>'status'<>'applied' then raise exception 'resume failed';end if;
 r:=public.palma_worktime_command(w,'activity','stop',3,gen_random_uuid());
 if r->>'status'<>'applied' then raise exception 'stop failed';end if;
 s:=public.palma_worktime_sessions(w,clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 hour');
 if jsonb_array_length(s->'items')<>2 then raise exception 'session ledger mismatch %',s;end if;
 r:=public.palma_time_command(other,null,gen_random_uuid(),'start',0);if r->>'status'<>'committed' then raise exception 'legacy start after release failed %',r;end if;legacy_id:=(r->>'session')::uuid;
 s:=public.palma_worktime_state(w);if s->>'other_activity'<>'true' then raise exception 'legacy activity was not visible as generic block';end if;
 r:=public.palma_worktime_command(w,'activity','start',4,gen_random_uuid());if r->>'status'<>'other_activity' then raise exception 'worktime start bypassed legacy';end if;
 r:=public.palma_time_command(other,legacy_id,gen_random_uuid(),'finish',1);if r->>'status'<>'committed' then raise exception 'legacy finish failed';end if;
 r:=public.palma_worktime_command(w,'activity','start',4,gen_random_uuid());if r->>'status'<>'applied' then raise exception 'worktime did not release legacy block';end if;
 r:=public.palma_worktime_command(w,'activity','stop',5,gen_random_uuid());if r->>'status'<>'applied' then raise exception 'worktime cleanup failed';end if;
 begin perform 1 from palma_private.worktime_clocks;raise exception 'direct table read';exception when insufficient_privilege then null;end;
end $$;
reset role;
insert into public.memberships(workspace_id,user_id,role) values((select v from wtfixture where k='w'),'10000000-0000-0000-0000-000000000072','admin');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000072',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000072","session_id":"90000000-0000-0000-0000-000000000072"}',true);
do $$ declare w uuid:=(select v from wtfixture where k='w');s jsonb;begin
 s:=public.palma_worktime_state(w);
 if s#>>'{activity,revision}'<>'0' then raise exception 'admin saw another actor clock';end if;
 s:=public.palma_worktime_sessions(w,clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 hour');
 if jsonb_array_length(s->'items')<>0 then raise exception 'admin saw another actor sessions';end if;
 begin perform public.palma_worktime_state((select v from wtfixture where k='other'));raise exception 'cross workspace read';exception when insufficient_privilege then null;end;
end $$;
rollback;
