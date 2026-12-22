\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('10000000-0000-0000-0000-000000000041','availability-a@example.invalid',now(),'authenticated','authenticated'),
 ('10000000-0000-0000-0000-000000000042','availability-b@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000041','10000000-0000-0000-0000-000000000041',now(),now()),
 ('90000000-0000-0000-0000-000000000042','10000000-0000-0000-0000-000000000042',now(),now());
create temp table avfixture(k text primary key,v uuid);
grant select,insert on avfixture to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000041',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000041","session_id":"90000000-0000-0000-0000-000000000041"}',true);
insert into avfixture values('w',public.palma_create_workspace('Availability fixture','firm'));
do $$ declare w uuid:=(select v from avfixture where k='w');s timestamptz:='2027-02-01 10:00+00';e timestamptz:='2027-02-01 11:00+00';r jsonb;begin
 r:=public.palma_calendar_preview(w,s,e,15,0);
 perform public.palma_calendar_record(w,'Private synthetic title',s,e,15,0,gen_random_uuid(),r->>'revision',false);
end $$;
reset role;
insert into public.memberships(workspace_id,user_id,role) values((select v from avfixture where k='w'),'10000000-0000-0000-0000-000000000042','admin');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000042',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000042","session_id":"90000000-0000-0000-0000-000000000042"}',true);
do $$ declare r jsonb;begin
 r:=public.palma_calendar_freebusy((select v from avfixture where k='w'),array['10000000-0000-0000-0000-000000000041'::uuid,'10000000-0000-0000-0000-000000000099'::uuid],'2027-02-01 09:00+00','2027-02-01 12:00+00');
 if r#>>'{participants,0,state}'<>'unknown' or r#>>'{participants,1,state}'<>'unknown' then raise exception 'unconsented projection';end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000041',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000041","session_id":"90000000-0000-0000-0000-000000000041"}',true);
insert into avfixture values('grant',public.palma_calendar_grant_availability((select v from avfixture where k='w'),'10000000-0000-0000-0000-000000000042',7));
do $$ begin
 if jsonb_array_length(public.palma_calendar_availability_grants((select v from avfixture where k='w'))->'items')<>1 then raise exception 'missing grant';end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000042',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000042","session_id":"90000000-0000-0000-0000-000000000042"}',true);
do $$ declare w uuid:=(select v from avfixture where k='w');r jsonb;begin
 r:=public.palma_calendar_freebusy(w,array['10000000-0000-0000-0000-000000000041'::uuid],'2027-02-01 10:00+00','2027-02-01 12:00+00');
 if r#>>'{participants,0,state}'<>'known' or jsonb_array_length(r#>'{participants,0,busy}')<>1 or
 (r#>>'{participants,0,busy,0,start}')::timestamptz<>timestamptz '2027-02-01 10:00+00' or
 (r#>>'{participants,0,busy,0,end}')::timestamptz<>timestamptz '2027-02-01 11:00+00' or r::text like '%Private synthetic title%' then raise exception 'incorrect or excessive projection';end if;
 if public.palma_calendar_revoke_availability(w,(select v from avfixture where k='grant')) then raise exception 'viewer revoked owner grant';end if;
 if jsonb_array_length(public.palma_calendar_list(w,'2027-02-01 09:00+00','2027-02-01 12:00+00')->'items')<>0 then raise exception 'grant exposed private calendar';end if;
 begin perform 1 from palma_private.calendar_availability_grants;raise exception 'direct read';exception when insufficient_privilege then null;end;
 begin perform public.palma_calendar_freebusy(w,array['10000000-0000-0000-0000-000000000041'::uuid],'2027-02-01','2027-03-01');raise exception 'unbounded query';exception when invalid_parameter_value then null;end;
end $$;
reset role;
update public.memberships set active=false where workspace_id=(select v from avfixture where k='w') and user_id='10000000-0000-0000-0000-000000000042';
update public.memberships set active=true where workspace_id=(select v from avfixture where k='w') and user_id='10000000-0000-0000-0000-000000000042';
set local role authenticated;
do $$ declare r jsonb;begin
 r:=public.palma_calendar_freebusy((select v from avfixture where k='w'),array['10000000-0000-0000-0000-000000000041'::uuid],'2027-02-01 09:00+00','2027-02-01 12:00+00');
 if r#>>'{participants,0,state}'<>'unknown' then raise exception 'reactivation restored consent';end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000041',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000041","session_id":"90000000-0000-0000-0000-000000000041"}',true);
do $$ declare w uuid:=(select v from avfixture where k='w');g uuid;begin
 g:=public.palma_calendar_grant_availability(w,'10000000-0000-0000-0000-000000000042',1);
 if not public.palma_calendar_revoke_availability(w,g) or public.palma_calendar_revoke_availability(w,g) then raise exception 'revocation not idempotent';end if;
end $$;
rollback;
