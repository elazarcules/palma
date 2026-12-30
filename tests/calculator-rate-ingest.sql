\set ON_ERROR_STOP on
begin;
create function pg_temp.put(f text,items jsonb,req uuid default gen_random_uuid(),h text default repeat('b',64)) returns text language sql as $$
 select concat_ws('/',r->>'added',r->>'review',r->>'unchanged') from public.palma_calc_rates_ingest(f,req,h,items) r$$;
create function pg_temp.one(s text,d text,v text) returns jsonb language sql as $$select jsonb_build_array(jsonb_build_object('series',s,'date',d,'value',v))$$;
create function pg_temp.same(name text,got text,want text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception '%: got % want %',name,got,want;end if;end$$;
do $$declare r text;f text;begin
 foreach r in array array['anon','authenticated'] loop
  foreach f in array array['public.palma_calc_rates_ingest(text,uuid,text,jsonb)','public.palma_calc_rates_failed(text,uuid,text)','public.palma_calc_rates_health()'] loop
   if has_function_privilege(r,f,'EXECUTE') then raise exception 'Client intake access % %',r,f;end if;end loop;end loop;
 foreach r in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(r,'palma_private.calc_series','SELECT,INSERT,UPDATE,DELETE') or has_table_privilege(r,'palma_private.calc_fetch_runs','SELECT,INSERT,UPDATE,DELETE') then raise exception 'Direct intake table %',r;end if;end loop;
end$$;
-- Synthetic values throughout; the intake itself runs as the service role.
grant execute on function pg_temp.put(text,jsonb,uuid,text),pg_temp.one(text,text,text),pg_temp.same(text,text,text) to service_role;
do $$declare n text;begin select nspname into n from pg_namespace where oid=pg_my_temp_schema();execute format('grant usage on schema %I to service_role',n);end$$;
set local role service_role;
do $$declare q uuid:=gen_random_uuid();b jsonb;begin
 b:='[{"series":"boi.usd-ils","date":"2026-01-06","value":"3.52"},{"series":"boi.usd-ils","date":"2026-01-05","value":"3.500"}]';
 -- CALC-13: valid values are added; a retry and a later identical fetch add nothing.
 perform pg_temp.same('first',pg_temp.put('boi-usd',b,q),'2/0/0');
 perform pg_temp.same('retry',pg_temp.put('boi-usd',b,q),'2/0/0');
 perform pg_temp.same('same again',pg_temp.put('boi-usd',b),'0/0/2');
 begin perform pg_temp.put('boi-usd',b,q,repeat('c',64));raise exception 'Reused request';exception when invalid_parameter_value then null;end;
 -- CALC-14: a jump waits for a person, once.
 perform pg_temp.same('jump',pg_temp.put('boi-usd',pg_temp.one('boi.usd-ils','2026-01-07','4.90')),'0/1/0');
 perform pg_temp.same('jump again',pg_temp.put('boi-usd',pg_temp.one('boi.usd-ils','2026-01-07','4.90')),'0/0/1');
 perform pg_temp.same('outside range',pg_temp.put('accountant-general',pg_temp.one('ag.late-fee','2026-01-01','7')),'0/1/0');
 -- CALC-15: a changed value for a known period is a new row.
 perform pg_temp.same('correction',pg_temp.put('boi-usd',pg_temp.one('boi.usd-ils','2026-01-06','3.53')),'1/0/0');
 perform pg_temp.same('after correction',pg_temp.put('boi-usd',pg_temp.one('boi.usd-ils','2026-01-06','3.53')),'0/0/1');
 perform pg_temp.same('large correction',pg_temp.put('boi-usd',pg_temp.one('boi.usd-ils','2026-01-05','3.80')),'0/1/0');
 perform pg_temp.same('quarter',pg_temp.put('accountant-general',pg_temp.one('ag.shekel-interest','2026-01-01','6')),'1/0/0');
 perform pg_temp.same('next quarter jump',pg_temp.put('accountant-general',pg_temp.one('ag.shekel-interest','2026-04-01','4.5')),'0/1/0');
 perform pg_temp.same('after a missing quarter',pg_temp.put('accountant-general',pg_temp.one('ag.shekel-interest','2026-07-01','4.5')),'1/0/0');
 -- Whole batches fail closed.
 foreach b in array array[pg_temp.one('cbs.cpi.base-2026','2026-01-01','100'),pg_temp.one('ag.late-fee','2026-01-01','4'),
  pg_temp.one('cbs.cpi.base-2024','2026-01-02','100'),pg_temp.one('cbs.cpi.base-2024','2026-01-01','-1'),pg_temp.one('cbs.cpi.base-2024','2026-01-01','1e2'),
  pg_temp.one('cbs.cpi.base-2024','2999-01-01','100'),pg_temp.one('cbs.cpi.base-2024',null,'100'),'[]'::jsonb,'{}'::jsonb,
  pg_temp.one('cbs.cpi.base-2024','2026-01-01','100')||pg_temp.one('cbs.cpi.base-2024','2026-01-01','101'),
  pg_temp.one('cbs.cpi.base-2024','2026-01-01','100')||pg_temp.one('unknown','2026-01-01','1')] loop
  begin perform pg_temp.put('cbs-cpi',b);raise exception 'Accepted %',b;exception when invalid_parameter_value then null;end;end loop;
 begin perform pg_temp.put('accountant-general',pg_temp.one('ag.shekel-interest','2026-02-01','5'));raise exception 'Mid-quarter';exception when invalid_parameter_value then null;end;
 -- CALC-16: failures are counted until the next success; no value changes.
 perform public.palma_calc_rates_failed('cbs-cpi',gen_random_uuid(),'http-503');
 perform public.palma_calc_rates_failed('cbs-cpi',gen_random_uuid(),'timeout');
 perform pg_temp.same('health failed',(select concat_ws('|',failures,last_error,stale,last_success is null) from public.palma_calc_rates_health() where feed='cbs-cpi'),'2|timeout|t|t');
 perform pg_temp.same('cpi',pg_temp.put('cbs-cpi',pg_temp.one('cbs.cpi.base-2024','2026-01-01','100')),'1/0/0');
 perform pg_temp.same('health ok',(select concat_ws('|',failures,last_error,stale) from public.palma_calc_rates_health() where feed='cbs-cpi'),'0|f');
 perform pg_temp.same('health review',(select waiting_review::text from public.palma_calc_rates_health() where feed='boi-usd'),'2');
end$$;
reset role;
do $$declare rid bigint;begin
 perform pg_temp.same('active values',(select string_agg(trim_scale((palma_private.calc_current_rate('boi.usd-ils',d::date)).value)::text,',' order by d) from generate_series('2026-01-05'::timestamp,'2026-01-06','1 day') d),'3.5,3.53');
 perform pg_temp.same('review not active',(palma_private.calc_current_rate('boi.usd-ils','2026-01-07')).value::text,null);
 perform pg_temp.same('fetched quarter feeds the calculators',(select concat_ws('|',trim_scale(value),state) from palma_private.calc_quarterly_segments('ag.shekel-interest','2026-01-01','2026-01-31',clock_timestamp())),'6|published');
 -- A declined value does not return on the next daily fetch.
 select id into rid from palma_private.calc_rate_log where series='boi.usd-ils' and valid_from='2026-01-07' and status='review';
 insert into palma_private.calc_rate_log(source,series,valid_from,value,status,raw_sha256,supersedes) values('manual','boi.usd-ils','2026-01-07',4.90,'rejected',repeat('d',64),rid);
 perform pg_temp.same('declined stays declined',pg_temp.put('boi-usd',pg_temp.one('boi.usd-ils','2026-01-07','4.90')),'0/0/1');
 begin update palma_private.calc_fetch_runs set ok=true;raise exception 'Mutable runs';exception when insufficient_privilege then null;end;
end$$;
rollback;
