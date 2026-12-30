-- Permanent register of faults in official publications, and of what was decided about each one
-- (CALC-36, CALC-37). A publication is never corrected silently. No client access.
alter table palma_private.calc_rate_log drop constraint calc_rate_log_source_check;
alter table palma_private.calc_rate_log add constraint calc_rate_log_source_check
 check(source in ('boi','cbs','accountant-general','gazette','enforcement','manual'));

create table palma_private.calc_source_issues(
 id bigint generated always as identity primary key,
 issue_key text not null unique check(issue_key ~ '^[a-z0-9][a-z0-9-]{2,79}$'),
 -- printed-period: the period is wrong. printed-value: a value is wrong.
 -- sources-disagree: two official sources show different values.
 kind text not null check(kind in ('printed-period','printed-value','sources-disagree')),
 source text not null check(source in ('boi','cbs','accountant-general','gazette','enforcement')),
 document text not null check(length(document) between 1 and 200),
 published_at date not null,
 url text not null check(url ~ '^https://' and length(url)<=2000),
 raw_sha256 text not null check(raw_sha256 ~ '^[a-f0-9]{64}$'),
 series text[] not null check(cardinality(series)>0 and array_position(series,null) is null),
 printed_from date not null,
 -- Structured facts for screens and documents. The finding is the internal record.
 details jsonb not null check(jsonb_typeof(details)='object'),
 finding text not null check(length(finding) between 20 and 2000),
 recorded_at timestamptz not null default clock_timestamp()
);
create index calc_source_issues_document on palma_private.calc_source_issues(raw_sha256);

create table palma_private.calc_source_decisions(
 id bigint generated always as identity primary key,
 issue_id bigint not null references palma_private.calc_source_issues(id),
 -- use: the values may be used for effective_from. hold: nobody decided. reject: never use.
 decision text not null check(decision in ('use','hold','reject')),
 effective_from date,
 -- person: somebody decided this case. rule: a standing rule was applied.
 authority text not null check(authority in ('person','rule')),
 authority_note text not null check(length(authority_note) between 5 and 500),
 reason text not null check(length(reason) between 20 and 2000),
 decided_by uuid references auth.users(id),
 decided_at timestamptz not null default clock_timestamp(),
 supersedes bigint unique,
 unique(id,issue_id),
 foreign key(supersedes,issue_id) references palma_private.calc_source_decisions(id,issue_id),
 check((decision='use')=(effective_from is not null)),
 check(supersedes<>id)
);
-- One line of decisions per issue: one first decision, and one successor for each.
create unique index calc_source_decisions_first on palma_private.calc_source_decisions(issue_id) where supersedes is null;
alter table palma_private.calc_rate_log add column issue_id bigint references palma_private.calc_source_issues(id);
create index calc_rate_log_issue on palma_private.calc_rate_log(issue_id) where issue_id is not null;

create trigger immutable before update or delete on palma_private.calc_source_issues
 for each row execute function palma_private.calc_append_only();
create trigger no_truncate before truncate on palma_private.calc_source_issues
 for each statement execute function palma_private.calc_append_only();
create trigger immutable before update or delete on palma_private.calc_source_decisions
 for each row execute function palma_private.calc_append_only();
create trigger no_truncate before truncate on palma_private.calc_source_decisions
 for each statement execute function palma_private.calc_append_only();
alter table palma_private.calc_source_issues enable row level security;
alter table palma_private.calc_source_decisions enable row level security;
revoke all on palma_private.calc_source_issues,palma_private.calc_source_decisions from public,anon,authenticated,service_role;

-- CALC-37. A value from a faulty publication becomes active only through its issue and a decision to use it.
create function palma_private.calc_rate_issue_guard() returns trigger
language plpgsql set search_path='' as $$
declare i palma_private.calc_source_issues%rowtype;c palma_private.calc_source_decisions%rowtype;
begin
 if new.status<>'active' then return new;end if;
 perform pg_advisory_xact_lock(hashtextextended('palma.calc.rates',0));
 if new.issue_id is null then
  if exists(select 1 from palma_private.calc_source_issues x where x.raw_sha256=new.raw_sha256 and new.series=any(x.series)) then
   raise exception 'This publication has a registered issue' using errcode='23514';end if;
  return new;end if;
 select * into i from palma_private.calc_source_issues where id=new.issue_id;
 if not found or i.raw_sha256<>new.raw_sha256 or i.source<>new.source or not new.series=any(i.series) then
  raise exception 'The issue belongs to another publication' using errcode='23514';end if;
 select * into c from palma_private.calc_source_decisions d where d.issue_id=i.id
  and not exists(select 1 from palma_private.calc_source_decisions n where n.supersedes=d.id);
 if not found or c.decision<>'use' or c.effective_from<>new.valid_from then
  raise exception 'No decision allows this value' using errcode='23514';end if;
 return new;
end$$;
create trigger issue_guard before insert on palma_private.calc_rate_log
 for each row execute function palma_private.calc_rate_issue_guard();

-- A new decision that no longer allows a value withdraws it. Earlier calculations keep their history.
create function palma_private.calc_decision_withdraws() returns trigger
language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('palma.calc.rates',0));
 insert into palma_private.calc_rate_log(source,series,valid_from,value,status,published_at,raw_sha256,supersedes,issue_id,note)
 select l.source,l.series,l.valid_from,l.value,'withdrawn',l.published_at,l.raw_sha256,l.id,l.issue_id,'Decision '||new.id
 from palma_private.calc_rate_log l where l.issue_id=new.issue_id and l.status='active'
 and (new.decision<>'use' or l.valid_from<>new.effective_from)
 and not exists(select 1 from palma_private.calc_rate_log x where x.supersedes=l.id and x.status in ('active','withdrawn'));
 return null;
end$$;
create trigger withdraw_rates after insert on palma_private.calc_source_decisions
 for each row execute function palma_private.calc_decision_withdraws();

-- A fault found later stops values that are already in use, until a decision allows them again.
create function palma_private.calc_issue_withdraws() returns trigger
language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('palma.calc.rates',0));
 insert into palma_private.calc_rate_log(source,series,valid_from,value,status,published_at,raw_sha256,supersedes,issue_id,note)
 select l.source,l.series,l.valid_from,l.value,'withdrawn',l.published_at,l.raw_sha256,l.id,new.id,'Issue '||new.issue_key
 from palma_private.calc_rate_log l where l.raw_sha256=new.raw_sha256 and l.series=any(new.series) and l.status='active'
 and not exists(select 1 from palma_private.calc_rate_log x where x.supersedes=l.id and x.status in ('active','withdrawn'));
 return null;
end$$;
create trigger withdraw_rates after insert on palma_private.calc_source_issues
 for each row execute function palma_private.calc_issue_withdraws();

-- CALC-36. The notes that a result must show for the rates that it used.
create function palma_private.calc_source_notes(p_series text,p_from date,p_to date,p_known_at timestamptz)
returns table(segment_from date,segment_to date,issue_key text,kind text,document text,url text,printed_from date,effective_from date,details jsonb,authority text)
language sql stable set search_path='' as $$
 select s.segment_from,s.segment_to,i.issue_key,i.kind,i.document,i.url,i.printed_from,d.effective_from,i.details,d.authority
 from palma_private.calc_quarterly_segments(p_series,p_from,p_to,p_known_at) s
 join palma_private.calc_rate_log l on l.id=s.log_id
 join palma_private.calc_source_issues i on i.id=l.issue_id
 join palma_private.calc_source_decisions d on d.issue_id=i.id and d.decided_at<=p_known_at
  and not exists(select 1 from palma_private.calc_source_decisions n where n.supersedes=d.id and n.decided_at<=p_known_at)
 order by s.segment_from$$;

revoke all on function palma_private.calc_rate_issue_guard(),palma_private.calc_decision_withdraws(),palma_private.calc_issue_withdraws(),
 palma_private.calc_source_notes(text,date,date,timestamptz) from public,anon,authenticated,service_role;
