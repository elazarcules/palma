-- Historical log of published rates and dated rules for calculators (CALC-05, 14, 15, 17, 20).
-- No client access, no fetching and no public RPC in this increment. Nothing is seeded.

-- Append-only. A correction, a review decision or a withdrawal is a new row.
create table palma_private.calc_rate_log(
 id bigint generated always as identity primary key,
 source text not null check(source in ('boi','cbs','accountant-general','manual')),
 series text not null check(series ~ '^[a-z0-9][a-z0-9.-]{0,79}$'),
 valid_from date not null check(isfinite(valid_from)),
 value numeric(12,6) not null check(value>=0),
 -- active: may be used. review: waiting for a person. rejected: review declined.
 -- withdrawn: cancels one earlier active row, which stays in the log.
 status text not null check(status in ('active','review','rejected','withdrawn')),
 published_at date,
 fetched_at timestamptz not null default clock_timestamp(),
 raw_sha256 text not null check(raw_sha256 ~ '^[a-f0-9]{64}$'),
 supersedes bigint,
 note text check(length(note)<=1000),
 unique(id,series,valid_from),
 -- A row may only supersede a row of the same series and period.
 foreign key(supersedes,series,valid_from) references palma_private.calc_rate_log(id,series,valid_from),
 check(status not in ('rejected','withdrawn') or supersedes is not null),
 check(supersedes<>id)
);
create index calc_rate_log_lookup on palma_private.calc_rate_log(series,valid_from,fetched_at desc,id desc);
create index calc_rate_log_supersedes on palma_private.calc_rate_log(supersedes) where supersedes is not null;

-- Tax brackets, fees and temporary orders. valid_to is the last day the rule applies.
create table palma_private.calc_rule_log(
 id bigint generated always as identity primary key,
 rule_key text not null check(rule_key ~ '^[a-z0-9][a-z0-9.-]{0,79}$'),
 valid_from date not null check(isfinite(valid_from)),
 valid_to date check(isfinite(valid_to)),
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 basis_url text not null check(basis_url ~ '^https://' and length(basis_url)<=2000),
 approved_by uuid not null references auth.users(id),
 recorded_at timestamptz not null default clock_timestamp(),
 supersedes bigint,
 unique(id,rule_key),
 foreign key(supersedes,rule_key) references palma_private.calc_rule_log(id,rule_key),
 check(valid_to is null or valid_to>=valid_from),
 check(supersedes<>id)
);
create index calc_rule_log_lookup on palma_private.calc_rule_log(rule_key,valid_from);
create index calc_rule_log_supersedes on palma_private.calc_rule_log(supersedes) where supersedes is not null;

create function palma_private.calc_append_only() returns trigger
language plpgsql set search_path='' as $$
begin raise exception 'Append-only log' using errcode='42501';end$$;
create trigger immutable before update or delete on palma_private.calc_rate_log
 for each row execute function palma_private.calc_append_only();
create trigger no_truncate before truncate on palma_private.calc_rate_log
 for each statement execute function palma_private.calc_append_only();
create trigger immutable before update or delete on palma_private.calc_rule_log
 for each row execute function palma_private.calc_append_only();
create trigger no_truncate before truncate on palma_private.calc_rule_log
 for each statement execute function palma_private.calc_append_only();
alter table palma_private.calc_rate_log enable row level security;
alter table palma_private.calc_rule_log enable row level security;
revoke all on palma_private.calc_rate_log,palma_private.calc_rule_log from public,anon,authenticated,service_role;

-- One source dates a quarter by the day before it starts (31 December for 1 January).
create function palma_private.calc_quarter_start(d date) returns date
language sql immutable set search_path='' as $$
 select case when date_trunc('quarter',(d+1)::timestamp)::date=d+1 then d+1
  else date_trunc('quarter',d::timestamp)::date end$$;

-- The rate of each quarter in a period, as it was known at p_known_at.
-- published: a rate for this quarter was in the log.
-- provisional: the quarter is running, its rate was not published yet, the previous rate is shown.
-- missing: no usable rate. value is null and nothing is guessed.
-- overdue: no rate more than ten days after the quarter started. An operating alert, not a legal rule.
create function palma_private.calc_quarterly_segments(p_series text,p_from date,p_to date,p_known_at timestamptz)
returns table(segment_from date,segment_to date,value numeric,state text,log_id bigint,overdue boolean)
language sql stable set search_path='' as $$
 with q as(
  select g::date qs,(g+interval '3 months'-interval '1 day')::date qe
  from generate_series(date_trunc('quarter',p_from::timestamp),p_to::timestamp,interval '3 months') g
  where p_from<=p_to
 ),known as(
  select distinct on(l.valid_from) l.valid_from,l.value,l.id
  from palma_private.calc_rate_log l
  where l.series=p_series and l.status='active' and l.fetched_at<=p_known_at
  and not exists(select 1 from palma_private.calc_rate_log x
   where x.supersedes=l.id and x.status in ('active','withdrawn') and x.fetched_at<=p_known_at)
  order by l.valid_from,l.fetched_at desc,l.id desc
 ),r as(
  select q.qs,q.qe,k.value v,k.id kid,p.value pv,p.id pid,d.today,
   k.id is null and p.id is not null and d.today between q.qs and q.qe as gap
  from q cross join(select (p_known_at at time zone 'Asia/Jerusalem')::date today) d
  left join known k on k.valid_from=q.qs
  left join known p on p.valid_from=(q.qs-interval '3 months')::date
 )
 select greatest(qs,p_from),least(qe,p_to),case when gap then pv else v end,
  case when kid is not null then 'published' when gap then 'provisional' else 'missing' end,
  case when gap then pid else kid end,kid is null and today>qs+10
 from r order by qs$$;

-- A calculation is final only when every quarter in it was published.
create function palma_private.calc_can_finalize(p_series text,p_from date,p_to date,p_known_at timestamptz)
returns boolean language sql stable set search_path='' as $$
 select coalesce(bool_and(state='published'),false)
 from palma_private.calc_quarterly_segments(p_series,p_from,p_to,p_known_at)$$;

-- The rule that applied on a day, as known at p_known_at. An expired rule returns null.
-- A corrected rule never reappears for days that its correction no longer covers.
create function palma_private.calc_rule_at(p_key text,p_day date,p_known_at timestamptz)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',l.id,'validFrom',l.valid_from,'validTo',l.valid_to,'basis',l.basis_url,'payload',l.payload)
 from palma_private.calc_rule_log l
 where l.rule_key=p_key and l.recorded_at<=p_known_at
 and p_day>=l.valid_from and(l.valid_to is null or p_day<=l.valid_to)
 and not exists(select 1 from palma_private.calc_rule_log x where x.supersedes=l.id and x.recorded_at<=p_known_at)
 order by l.recorded_at desc,l.id desc limit 1$$;

revoke all on function palma_private.calc_append_only(),palma_private.calc_quarter_start(date),
 palma_private.calc_quarterly_segments(text,date,date,timestamptz),
 palma_private.calc_can_finalize(text,date,date,timestamptz),
 palma_private.calc_rule_at(text,date,timestamptz) from public,anon,authenticated,service_role;
