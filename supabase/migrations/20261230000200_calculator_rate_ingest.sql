-- Server-side intake for fetched rates (CALC-13, 14, 15, 16). Service role only; no scheduler here.
-- Limits below are operating checks that stop obvious errors. They are not legal limits.
create table palma_private.calc_series(
 series text primary key check(series ~ '^[a-z0-9][a-z0-9.-]{0,79}$'),
 feed text not null check(feed ~ '^[a-z0-9-]{1,40}$'),
 source text not null check(source in ('boi','cbs','accountant-general')),
 cadence text not null check(cadence in ('daily','monthly','quarterly')),
 min_value numeric(12,6) not null, max_value numeric(12,6) not null,
 max_change numeric(12,6) not null check(max_change>0),
 check(min_value>=0 and min_value<max_value)
);
insert into palma_private.calc_series values
 ('boi.usd-ils','boi-usd','boi','daily',1,10,0.25),
 ('boi.eur-ils','boi-eur','boi','daily',1,12,0.25),
 ('boi.interest','boi-interest','boi','daily',0,20,1),
 -- The base year is part of the name: values of two bases must never be compared.
 ('cbs.cpi.base-2024','cbs-cpi','cbs','monthly',50,200,2),
 ('ag.shekel-interest','accountant-general','accountant-general','quarterly',0,20,1),
 ('ag.linked-interest','accountant-general','accountant-general','quarterly',0,20,1),
 ('ag.late-fee','accountant-general','accountant-general','quarterly',2,6,0.75);

create table palma_private.calc_fetch_runs(
 request_id uuid primary key,
 feed text not null,
 ok boolean not null,
 raw_sha256 text check(raw_sha256 ~ '^[a-f0-9]{64}$'),
 error_code text check(error_code ~ '^[a-z0-9-]{1,60}$'),
 added integer not null default 0, review integer not null default 0, unchanged integer not null default 0,
 finished_at timestamptz not null default clock_timestamp(),
 check(ok=(error_code is null) and ok=(raw_sha256 is not null))
);
create index calc_fetch_runs_feed on palma_private.calc_fetch_runs(feed,finished_at desc);
create trigger immutable before update or delete on palma_private.calc_fetch_runs
 for each row execute function palma_private.calc_append_only();
create trigger no_truncate before truncate on palma_private.calc_fetch_runs
 for each statement execute function palma_private.calc_append_only();
alter table palma_private.calc_series enable row level security;
alter table palma_private.calc_fetch_runs enable row level security;
revoke all on palma_private.calc_series,palma_private.calc_fetch_runs from public,anon,authenticated,service_role;

-- The usable row for one exact period, now.
create function palma_private.calc_current_rate(p_series text,p_day date) returns palma_private.calc_rate_log
language sql stable set search_path='' as $$
 select l from palma_private.calc_rate_log l
 where l.series=p_series and l.valid_from=p_day and l.status='active'
 and not exists(select 1 from palma_private.calc_rate_log x where x.supersedes=l.id and x.status in ('active','withdrawn'))
 order by l.fetched_at desc,l.id desc limit 1$$;

-- p_items: [{"series":"boi.usd-ils","date":"2026-12-29","value":"3.321"}]. One feed, all or nothing.
create function public.palma_calc_rates_ingest(p_feed text,p_request uuid,p_sha256 text,p_items jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r record;s palma_private.calc_series%rowtype;cur palma_private.calc_rate_log%rowtype;prev numeric;
 run palma_private.calc_fetch_runs%rowtype;d date;v numeric;st text;why text;
 today date:=(clock_timestamp() at time zone 'Asia/Jerusalem')::date;a int:=0;w int:=0;u int:=0;
begin
 if p_feed is null or p_request is null or p_sha256 is null or p_sha256 !~ '^[a-f0-9]{64}$'
 or p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items) not between 1 and 500 then
  raise exception 'Invalid batch' using errcode='22023';end if;
 -- One writer at a time, so two overlapping fetches cannot add the same value twice.
 perform pg_advisory_xact_lock(hashtextextended('palma.calc.rates',0));
 select * into run from palma_private.calc_fetch_runs where request_id=p_request;
 if found then
  if run.feed<>p_feed or run.raw_sha256 is distinct from p_sha256 then raise exception 'Request reused' using errcode='22023';end if;
  return jsonb_build_object('added',run.added,'review',run.review,'unchanged',run.unchanged);end if;
 if exists(select 1 from jsonb_array_elements(p_items) i group by i->>'series',i->>'date' having count(*)>1) then
  raise exception 'Duplicate period' using errcode='22023';end if;
 for r in select i->>'series' as series,i->>'date' as day,i->>'value' as val from jsonb_array_elements(p_items) i order by i->>'series',i->>'date' loop
  select * into s from palma_private.calc_series where series=r.series and feed=p_feed;
  if not found then raise exception 'Unregistered series' using errcode='22023';end if;
  if r.day is null or r.day !~ '^\d{4}-\d{2}-\d{2}$' or r.val is null or r.val !~ '^\d{1,5}(\.\d{1,6})?$' then
   raise exception 'Invalid item' using errcode='22023';end if;
  d:=r.day::date;v:=r.val::numeric;
  if (s.cadence='monthly' and extract(day from d)<>1) or (s.cadence='quarterly' and d<>date_trunc('quarter',d::timestamp)::date)
  or d>today+(case s.cadence when 'quarterly' then 31 else 0 end) then raise exception 'Invalid period' using errcode='22023';end if;
  cur:=palma_private.calc_current_rate(r.series,d);
  if cur.id is not null and cur.value=v then u:=u+1;continue;end if;
  -- The same value is already waiting for a person, or was declined: do not add it again every day.
  if exists(select 1 from palma_private.calc_rate_log x where x.series=r.series and x.valid_from=d and x.value=v
   and x.status in ('review','rejected') and x.supersedes is not distinct from cur.id)
  or exists(select 1 from palma_private.calc_rate_log x join palma_private.calc_rate_log y on y.id=x.supersedes
   where x.series=r.series and x.valid_from=d and x.status in ('rejected','withdrawn') and y.value=v) then u:=u+1;continue;end if;
  -- Compare with a neighbouring period only. After a gap in the log an old value proves nothing.
  select p.value into prev from palma_private.calc_rate_log p
   where p.series=r.series and p.valid_from<d and p.status='active'
   and p.valid_from>=d-(case s.cadence when 'quarterly' then 92 when 'monthly' then 31 else 14 end)
   and not exists(select 1 from palma_private.calc_rate_log x where x.supersedes=p.id and x.status in ('active','withdrawn'))
   order by p.valid_from desc,p.fetched_at desc,p.id desc limit 1;
  why:=case when v<s.min_value or v>s.max_value then 'outside-range'
   when abs(v-prev)>s.max_change then 'large-change'
   when cur.id is not null and abs(v-cur.value)>s.max_change then 'large-correction' end;
  st:=case when why is null then 'active' else 'review' end;
  insert into palma_private.calc_rate_log(source,series,valid_from,value,status,raw_sha256,supersedes,note)
  values(s.source,r.series,d,v,st,p_sha256,cur.id,why);
  if st='active' then a:=a+1;else w:=w+1;end if;
 end loop;
 insert into palma_private.calc_fetch_runs(request_id,feed,ok,raw_sha256,added,review,unchanged) values(p_request,p_feed,true,p_sha256,a,w,u);
 return jsonb_build_object('added',a,'review',w,'unchanged',u);
end$$;

create function public.palma_calc_rates_failed(p_feed text,p_request uuid,p_code text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_request is null or p_code is null or not exists(select 1 from palma_private.calc_series where feed=p_feed) then raise exception 'Invalid failure' using errcode='22023';end if;
 insert into palma_private.calc_fetch_runs(request_id,feed,ok,error_code) values(p_request,p_feed,false,p_code) on conflict(request_id) do nothing;
end$$;

-- Operating state per feed. stale: no successful fetch in 36 hours.
create function public.palma_calc_rates_health()
returns table(feed text,last_success timestamptz,failures bigint,last_error text,waiting_review bigint,stale boolean)
language sql stable security definer set search_path='' as $$
 with f as(select distinct s.feed from palma_private.calc_series s),
 g as(select f.feed,(select max(r.finished_at) from palma_private.calc_fetch_runs r where r.feed=f.feed and r.ok) ok_at from f)
 select g.feed,g.ok_at,
  (select count(*) from palma_private.calc_fetch_runs r where r.feed=g.feed and not r.ok and(g.ok_at is null or r.finished_at>g.ok_at)),
  (select r.error_code from palma_private.calc_fetch_runs r where r.feed=g.feed and not r.ok and(g.ok_at is null or r.finished_at>g.ok_at) order by r.finished_at desc limit 1),
  (select count(*) from palma_private.calc_rate_log l join palma_private.calc_series s using(series) where s.feed=g.feed and l.status='review'
   and not exists(select 1 from palma_private.calc_rate_log x where x.supersedes=l.id)),
  g.ok_at is null or g.ok_at<clock_timestamp()-interval '36 hours'
 from g order by g.feed$$;

revoke all on function palma_private.calc_current_rate(text,date),
 public.palma_calc_rates_ingest(text,uuid,text,jsonb),public.palma_calc_rates_failed(text,uuid,text),
 public.palma_calc_rates_health() from public,anon,authenticated,service_role;
grant execute on function public.palma_calc_rates_ingest(text,uuid,text,jsonb),public.palma_calc_rates_failed(text,uuid,text),
 public.palma_calc_rates_health() to service_role;
