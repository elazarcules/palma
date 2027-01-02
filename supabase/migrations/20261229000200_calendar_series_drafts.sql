-- Durable recurrence planning only. No live calendar event or availability mutation.
create table palma_private.calendar_series_drafts(
 workspace_id uuid not null,owner_id uuid not null,series_id uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,owner_id,series_id),
 foreign key(workspace_id,owner_id) references public.memberships(workspace_id,user_id)
);
create table palma_private.calendar_series_versions(
 workspace_id uuid not null,owner_id uuid not null,series_id uuid not null,
 revision integer not null check(revision>0),operation_id uuid not null,
 payload jsonb not null,nominal_dates date[] not null,
 created_at timestamptz not null default clock_timestamp(),
 primary key(workspace_id,owner_id,series_id,revision),
 unique(workspace_id,owner_id,operation_id),
 foreign key(workspace_id,owner_id,series_id) references palma_private.calendar_series_drafts(workspace_id,owner_id,series_id),
 check(cardinality(nominal_dates) between 1 and 366)
);
alter table palma_private.calendar_series_drafts enable row level security;
alter table palma_private.calendar_series_versions enable row level security;
revoke all on palma_private.calendar_series_drafts,palma_private.calendar_series_versions from public,anon,authenticated,service_role;

create function palma_private.calendar_series_immutable() returns trigger
language plpgsql set search_path='' as $immutable$
begin raise exception 'Series history is immutable' using errcode='22023';end $immutable$;
create trigger calendar_series_versions_immutable before update or delete on palma_private.calendar_series_versions
for each row execute function palma_private.calendar_series_immutable();
revoke all on function palma_private.calendar_series_immutable() from public,anon,authenticated,service_role;

create function palma_private.calendar_series_date(v text) returns date
language plpgsql stable set search_path='' as $date$
declare d date;
begin
 if v is null or v !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or v<'1900-01-02' or v>'2099-12-30' then
  raise exception 'Invalid civil date' using errcode='22023';end if;
 begin d:=v::date;exception when datetime_field_overflow or invalid_datetime_format then
  raise exception 'Invalid civil date' using errcode='22023';end;
 if to_char(d,'YYYY-MM-DD')<>v then raise exception 'Invalid civil date' using errcode='22023';end if;
 return d;
end $date$;
create function palma_private.calendar_series_number(v jsonb,lo integer,hi integer) returns integer
language plpgsql immutable set search_path='' as $number$
declare n integer;
begin
 if jsonb_typeof(v) is distinct from 'number' or (v#>>'{}') !~ '^[0-9]{1,4}$' then
  raise exception 'Invalid integer' using errcode='22023';end if;
 n:=(v#>>'{}')::integer;
 if n<lo or n>hi then raise exception 'Integer outside bounds' using errcode='22023';end if;
 return n;
end $number$;

-- Validate the finite civil recurrence independently of the client. This does
-- not resolve civil minutes into UTC or certify availability.
create function palma_private.calendar_series_validate(p jsonb) returns date[]
language plpgsql stable set search_path='' as $validate$
declare a date; z date; d date; freq text; step_n integer; wanted integer;
 days jsonb; nominal date[]:='{}'; week_anchor date; month_delta integer;
 k text; v jsonb; override_day date; n integer;
begin
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>131072
 or not (p ?& array['title','startDate','untilDate','time','durationMinutes','frequency','interval','fold','count','weekdays','before','after','overrides'])
 or p-array['title','startDate','untilDate','time','durationMinutes','frequency','interval','fold','count','weekdays','before','after','overrides']<>'{}'::jsonb
 then raise exception 'Invalid series payload' using errcode='22023';end if;
 if jsonb_typeof(p->'title') is distinct from 'string' or length(btrim(p->>'title')) not between 1 and 240
 or (p->>'title') ~ '[[:cntrl:]]' or coalesce(p->>'time','') !~ '^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$'
 or coalesce(p->>'fold','') not in ('review','earlier','later')
 or coalesce(p->>'frequency','') not in ('daily','weekly','monthly')
 then raise exception 'Invalid series fields' using errcode='22023';end if;
 a:=palma_private.calendar_series_date(p->>'startDate');z:=palma_private.calendar_series_date(p->>'untilDate');
 if z<a or z-a>365 then raise exception 'Invalid series range' using errcode='22023';end if;
 perform palma_private.calendar_series_number(p->'durationMinutes',10,1440);
 perform palma_private.calendar_series_number(p->'before',0,120);
 perform palma_private.calendar_series_number(p->'after',0,120);
 step_n:=palma_private.calendar_series_number(p->'interval',1,52);
 wanted:=case when p->'count'='null'::jsonb then null else palma_private.calendar_series_number(p->'count',1,366) end;
 freq:=p->>'frequency';days:=p->'weekdays';
 if jsonb_typeof(days) is distinct from 'array' then raise exception 'Invalid weekdays' using errcode='22023';end if;
 if freq='weekly' then
  if jsonb_array_length(days) not between 1 and 7 then raise exception 'Invalid weekdays' using errcode='22023';end if;
  for v in select value from jsonb_array_elements(days) loop perform palma_private.calendar_series_number(v,0,6);end loop;
  select count(distinct value) into n from jsonb_array_elements(days);
  if n<>jsonb_array_length(days) or not (days @> jsonb_build_array(extract(dow from a)::integer))
  then raise exception 'Invalid weekly anchor' using errcode='22023';end if;
 elsif days<>'[]'::jsonb then raise exception 'Unexpected weekdays' using errcode='22023';end if;
 week_anchor:=a-(extract(isodow from a)::integer-1);
 for d in select a+i from generate_series(0,z-a) as g(i) loop
  exit when wanted is not null and cardinality(nominal)>=wanted;
  month_delta:=(extract(year from d)::integer-extract(year from a)::integer)*12+extract(month from d)::integer-extract(month from a)::integer;
  if (freq='daily' and (d-a)%step_n=0)
   or (freq='weekly' and ((d-week_anchor)/7)%step_n=0 and days @> jsonb_build_array(extract(dow from d)::integer))
   or (freq='monthly' and month_delta%step_n=0 and extract(day from d)=extract(day from a))
  then nominal:=array_append(nominal,d);end if;
 end loop;
 if cardinality(nominal)=0 then raise exception 'Empty series' using errcode='22023';end if;
 -- An unsatisfied optional count is permitted in a draft, not an execution authorization.
 if jsonb_typeof(p->'overrides') is distinct from 'object' then raise exception 'Invalid overrides' using errcode='22023';end if;
 for k,v in select key,value from jsonb_each(p->'overrides') loop
  override_day:=palma_private.calendar_series_date(k);
  if not (override_day=any(nominal)) or jsonb_typeof(v) is distinct from 'object' then
   raise exception 'Unknown occurrence override' using errcode='22023';end if;
  if v->>'kind'='cancel' then
   if v<>jsonb_build_object('kind','cancel') then raise exception 'Invalid cancellation' using errcode='22023';end if;
  elsif v->>'kind'='reschedule' then
   if not(v ?& array['kind','date','time','durationMinutes','fold'])
    or v-array['kind','date','time','durationMinutes','fold']<>'{}'::jsonb
    or coalesce(v->>'time','') !~ '^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$'
    or coalesce(v->>'fold','') not in ('review','earlier','later')
   then raise exception 'Invalid reschedule' using errcode='22023';end if;
   perform palma_private.calendar_series_date(v->>'date');
   perform palma_private.calendar_series_number(v->'durationMinutes',10,1440);
  else raise exception 'Unknown override kind' using errcode='22023';end if;
 end loop;
 return nominal;
end $validate$;
revoke all on function palma_private.calendar_series_date(text),palma_private.calendar_series_number(jsonb,integer,integer),palma_private.calendar_series_validate(jsonb) from public,anon,authenticated,service_role;

create function public.palma_calendar_series_draft_save(p_workspace uuid,p_series uuid,p_operation uuid,p_expected integer,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $save$
declare u uuid:=palma_private.calendar_actor(p_workspace); latest integer; dates date[]; prior palma_private.calendar_series_versions%rowtype;
begin
 if p_series is null or p_operation is null or p_expected is null or p_expected<0 or p_expected>=2147483647 then
  raise exception 'Invalid series revision' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_workspace::text||':'||u::text||':calendar',0));
 if palma_private.calendar_actor(p_workspace) is distinct from u then raise exception 'Access denied' using errcode='42501';end if;
 select * into prior from palma_private.calendar_series_versions where workspace_id=p_workspace and owner_id=u and operation_id=p_operation;
 if found then
  if prior.series_id is distinct from p_series or prior.revision<>p_expected+1 or prior.payload is distinct from p_payload then
   raise exception 'Series operation changed' using errcode='22023';end if;
  return jsonb_build_object('status','saved','series',p_series,'revision',prior.revision,'replayed',true,'publishable',false);
 end if;
 select coalesce(max(revision),0) into latest from palma_private.calendar_series_versions where workspace_id=p_workspace and owner_id=u and series_id=p_series;
 if latest<>p_expected then return jsonb_build_object('status','stale','revision',latest,'publishable',false);end if;
 dates:=palma_private.calendar_series_validate(p_payload);
 if latest=0 then insert into palma_private.calendar_series_drafts(workspace_id,owner_id,series_id) values(p_workspace,u,p_series);end if;
 insert into palma_private.calendar_series_versions(workspace_id,owner_id,series_id,revision,operation_id,payload,nominal_dates)
 values(p_workspace,u,p_series,latest+1,p_operation,p_payload,dates);
 perform palma_private.record_event(p_workspace,'calendar.series_draft_saved',p_series);
 return jsonb_build_object('status','saved','series',p_series,'revision',latest+1,'replayed',false,'publishable',false);
end $save$;

create function public.palma_calendar_series_draft_read(p_workspace uuid,p_series uuid,p_revision integer default null) returns jsonb
language plpgsql stable security definer set search_path='' as $read$
declare u uuid:=palma_private.calendar_actor(p_workspace); v palma_private.calendar_series_versions%rowtype;
begin
 select * into v from palma_private.calendar_series_versions where workspace_id=p_workspace and owner_id=u and series_id=p_series
 and (p_revision is null or revision=p_revision) order by revision desc limit 1;
 if not found then raise exception 'Access denied' using errcode='42501';end if;
 return jsonb_build_object('series',v.series_id,'revision',v.revision,'payload',v.payload,'nominalDates',to_jsonb(v.nominal_dates),'publishable',false);
end $read$;
revoke all on function public.palma_calendar_series_draft_save(uuid,uuid,uuid,integer,jsonb),public.palma_calendar_series_draft_read(uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.palma_calendar_series_draft_save(uuid,uuid,uuid,integer,jsonb),public.palma_calendar_series_draft_read(uuid,uuid,integer) to authenticated;
