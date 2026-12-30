\set ON_ERROR_STOP on
begin;
-- Synthetic values on a synthetic series. Not published legal rates.
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('10000000-0000-0000-0000-0000000000c1','calc@example.invalid',now(),'authenticated','authenticated');
create function pg_temp.add(d date,v numeric,at timestamptz,st text default 'active',sup bigint default null) returns bigint language sql as $$
 insert into palma_private.calc_rate_log(source,series,valid_from,value,status,fetched_at,raw_sha256,supersedes)
 values('manual','synthetic',palma_private.calc_quarter_start(d),v,st,at,repeat('a',64),sup) returning id$$;
create function pg_temp.seg(f date,t date,k timestamptz) returns text language sql as $$
 select string_agg(concat_ws('|',segment_from,segment_to,trim_scale(value),state,overdue),' ; ' order by segment_from)
 from palma_private.calc_quarterly_segments('synthetic',f,t,k)$$;
create function pg_temp.same(name text,got text,want text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception '%: got % want %',name,got,want;end if;end$$;
do $$declare r text;f text;begin
 foreach r in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(r,'palma_private.calc_rate_log','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
  or has_table_privilege(r,'palma_private.calc_rule_log','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') then raise exception 'Direct table access %',r;end if;
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace='palma_private'::regnamespace and p.proname like 'calc\_%' loop
   if has_function_privilege(r,f,'EXECUTE') then raise exception 'Direct function access % %',r,f;end if;end loop;
 end loop;
end$$;
do $$declare old_id bigint;rev bigint;bad bigint;k timestamptz:='2027-01-03 10:00+02';begin
 perform pg_temp.add('2026-07-01',5,'2026-07-02');
 -- The source dates the next quarter 30 September.
 perform pg_temp.add('2026-09-30',4,'2026-10-02');
 perform pg_temp.same('source day before the quarter',(select max(valid_from)::text from palma_private.calc_rate_log),'2026-10-01');
 -- CALC-17: only the days of the running quarter are provisional.
 perform pg_temp.same('gap split',pg_temp.seg('2026-12-01','2027-01-03',k),
  '2026-12-01|2026-12-31|4|published|f ; 2027-01-01|2027-01-03|4|provisional|f');
 if palma_private.calc_can_finalize('synthetic','2026-12-01','2027-01-03',k) then raise exception 'Provisional finalized';end if;
 if not palma_private.calc_can_finalize('synthetic','2026-07-01','2026-12-31',k) then raise exception 'Published blocked';end if;
 -- The quarter begins at midnight in Israel, which is still 31 December in UTC.
 perform pg_temp.same('Israel midnight',pg_temp.seg('2027-01-01','2027-01-01','2026-12-31 22:30+00'),'2027-01-01|2027-01-01|4|provisional|f');
 perform pg_temp.same('late publication alert',pg_temp.seg('2027-01-01','2027-01-12','2027-01-12 10:00+02'),'2027-01-01|2027-01-12|4|provisional|t');
 -- CALC-14: a value in review, and its rejection, change nothing.
 rev:=pg_temp.add('2027-01-01',99,'2027-01-05','review');
 perform pg_temp.add('2027-01-01',99,'2027-01-06','rejected',rev);
 perform pg_temp.same('review unused',pg_temp.seg('2027-01-01','2027-01-07','2027-01-07 10:00+02'),'2027-01-01|2027-01-07|4|provisional|f');
 bad:=pg_temp.add('2027-01-01',3,'2027-01-08');
 if not palma_private.calc_can_finalize('synthetic','2026-12-01','2027-01-09','2027-01-09') then raise exception 'Published gap blocked';end if;
 -- CALC-15: a correction wins from the day it arrived. Earlier knowledge is unchanged.
 perform pg_temp.add('2027-01-01',3.5,'2027-02-01','active',bad);
 perform pg_temp.same('before correction',pg_temp.seg('2027-01-01','2027-01-09','2027-01-09'),'2027-01-01|2027-01-09|3|published|f');
 perform pg_temp.same('after correction',pg_temp.seg('2027-01-01','2027-01-09','2027-02-02'),'2027-01-01|2027-01-09|3.5|published|f');
 -- Withdrawing the correction must not bring back the value it corrected.
 select max(id) into old_id from palma_private.calc_rate_log;
 perform pg_temp.add('2027-01-01',3.5,'2027-02-03','withdrawn',old_id);
 perform pg_temp.same('withdrawn',pg_temp.seg('2027-01-01','2027-01-09','2027-02-04'),'2027-01-01|2027-01-09|4|provisional|t');
 perform pg_temp.same('past gap is missing',pg_temp.seg('2026-01-01','2026-03-31',k),'2026-01-01|2026-03-31|missing|t');
 if palma_private.calc_can_finalize('synthetic','2026-03-01','2026-07-31',k) or palma_private.calc_can_finalize('synthetic','2026-12-31','2026-12-01',k)
 or palma_private.calc_can_finalize('unknown','2026-12-01','2026-12-31',k) then raise exception 'Unknown finalized';end if;
 begin perform pg_temp.add('2026-04-01',1,now(),'withdrawn',old_id);raise exception 'Cross-period correction';exception when foreign_key_violation then null;end;
 begin perform pg_temp.add('2026-04-01',1,now(),'withdrawn');raise exception 'Withdrawal of nothing';exception when check_violation then null;end;
end$$;
do $$declare a bigint;u uuid:='10000000-0000-0000-0000-0000000000c1';s text;begin
 insert into palma_private.calc_rule_log(rule_key,valid_from,valid_to,payload,basis_url,approved_by,recorded_at)
 values('synthetic-order','2026-01-01','2027-02-10','{"v":1}','https://example.invalid/a',u,'2026-01-01') returning id into a;
 -- CALC-20: the last day is included and the next day has no rule.
 if palma_private.calc_rule_at('synthetic-order','2027-02-10',now()+interval '1 year')->'payload' is distinct from '{"v":1}' then raise exception 'Last day';end if;
 if palma_private.calc_rule_at('synthetic-order','2027-02-11',now()+interval '1 year') is not null then raise exception 'Expired rule used';end if;
 insert into palma_private.calc_rule_log(rule_key,valid_from,valid_to,payload,basis_url,approved_by,recorded_at,supersedes)
 values('synthetic-order','2026-01-01','2026-06-30','{"v":2}','https://example.invalid/b',u,'2026-06-01',a);
 if palma_private.calc_rule_at('synthetic-order','2026-08-01','2026-07-01') is not null then raise exception 'Shortened rule reappeared';end if;
 if palma_private.calc_rule_at('synthetic-order','2026-08-01','2026-05-01')->'payload' is distinct from '{"v":1}' then raise exception 'History changed';end if;
 foreach s in array array['update palma_private.calc_rate_log set value=1','delete from palma_private.calc_rate_log','truncate palma_private.calc_rate_log',
  'update palma_private.calc_rule_log set valid_to=null','delete from palma_private.calc_rule_log','truncate palma_private.calc_rule_log'] loop
  begin execute s;raise exception 'Mutable log: %',s;exception when insufficient_privilege then null;end;end loop;
end$$;
rollback;
