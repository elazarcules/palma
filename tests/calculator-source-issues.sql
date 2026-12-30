\set ON_ERROR_STOP on
begin;
create function pg_temp.same(name text,got text,want text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception '%: got % want %',name,got,want;end if;end$$;
create function pg_temp.issue(k text,h text) returns bigint language sql as $$
 insert into palma_private.calc_source_issues(issue_key,kind,source,document,published_at,url,raw_sha256,series,printed_from,details,finding)
 values(k,'printed-period','gazette','Synthetic','2030-01-02','https://example.invalid/n',h,array['synthetic-issue'],'2030-01-01','{}','Synthetic finding for a database test') returning id$$;
create function pg_temp.decide(i bigint,what text,eff date,sup bigint default null) returns bigint language sql as $$
 insert into palma_private.calc_source_decisions(issue_id,decision,effective_from,authority,authority_note,reason,supersedes)
 values(i,what,eff,'person','Synthetic person','Synthetic reason for a database test',sup) returning id$$;
create function pg_temp.rate(d date,i bigint,h text,st text default 'active',s text default 'synthetic-issue') returns bigint language sql as $$
 insert into palma_private.calc_rate_log(source,series,valid_from,value,status,raw_sha256,issue_id) values('gazette',s,d,5,st,h,i) returning id$$;
create function pg_temp.denied(name text,d date,i bigint,h text,s text default 'synthetic-issue') returns void language plpgsql as $$
begin perform pg_temp.rate(d,i,h,'active',s);raise exception 'Accepted: %',name;exception when check_violation then null;end$$;
do $$declare r text;f text;t text;begin
 foreach r in array array['anon','authenticated','service_role'] loop
  foreach t in array array['calc_source_issues','calc_source_decisions'] loop
   if has_table_privilege(r,'palma_private.'||t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') then raise exception 'Direct access % %',r,t;end if;end loop;
  foreach f in array array['palma_private.calc_source_notes(text,date,date,timestamptz)','palma_private.calc_rate_issue_guard()','palma_private.calc_decision_withdraws()','palma_private.calc_issue_withdraws()'] loop
   if has_function_privilege(r,f,'EXECUTE') then raise exception 'Direct function % %',r,f;end if;end loop;end loop;
end$$;
do $$declare h text:=repeat('e',64);i bigint;o bigint;d1 bigint;d2 bigint;k timestamptz;s text;begin
 i:=pg_temp.issue('synthetic-one',h);o:=pg_temp.issue('synthetic-two',repeat('f',64));
 -- CALC-37: no link, no decision, a held issue, or another publication: the value is refused.
 perform pg_temp.denied('hidden issue','2030-01-01',null,h);
 perform pg_temp.denied('no decision','2030-04-01',i,h);
 perform pg_temp.rate('2030-04-01',i,h,'review');
 d1:=pg_temp.decide(i,'hold',null);perform pg_temp.denied('held','2030-04-01',i,h);
 d2:=pg_temp.decide(i,'use','2030-04-01',d1);
 perform pg_temp.denied('printed quarter','2030-01-01',i,h);
 perform pg_temp.denied('other document','2030-04-01',i,repeat('a',64));
 perform pg_temp.denied('other issue','2030-04-01',o,h);
 perform pg_temp.denied('other series','2030-04-01',i,h,'synthetic-else');
 perform pg_temp.rate('2030-04-01',i,h);k:=clock_timestamp();
 if not palma_private.calc_can_finalize('synthetic-issue','2030-04-01','2030-06-30',k) then raise exception 'Decided value unusable';end if;
 perform pg_temp.same('note',(select concat_ws('|',segment_from,issue_key,printed_from,effective_from,authority) from palma_private.calc_source_notes('synthetic-issue','2030-04-01','2030-06-30',k)),'2030-04-01|synthetic-one|2030-01-01|2030-04-01|person');
 -- One line of decisions only.
 begin perform pg_temp.decide(i,'hold',null);raise exception 'Second first decision';exception when unique_violation then null;end;
 begin perform pg_temp.decide(i,'hold',null,d1);raise exception 'Forked decision';exception when unique_violation then null;end;
 begin perform pg_temp.decide(o,'hold',null,d2);raise exception 'Decision crossed issues';exception when foreign_key_violation then null;end;
 begin perform pg_temp.decide(o,'use',null);raise exception 'Use without a period';exception when check_violation then null;end;
 -- A reversed decision withdraws the value, and the past stays readable.
 perform pg_temp.decide(i,'reject',null,d2);
 if palma_private.calc_can_finalize('synthetic-issue','2030-04-01','2030-06-30',clock_timestamp()) then raise exception 'Rejected value used';end if;
 if not palma_private.calc_can_finalize('synthetic-issue','2030-04-01','2030-06-30',k) then raise exception 'History changed';end if;
 perform pg_temp.same('past note',(select issue_key from palma_private.calc_source_notes('synthetic-issue','2030-04-01','2030-06-30',k)),'synthetic-one');
 foreach s in array array['update palma_private.calc_source_issues set finding=finding','delete from palma_private.calc_source_decisions','truncate palma_private.calc_source_decisions'] loop
  begin execute s;raise exception 'Mutable register: %',s;exception when insufficient_privilege then null;end;end loop;
end$$;
do $$declare h text:=repeat('d',64);i bigint;begin
 -- A fault found after the value was in use: stopped, then allowed again by a decision.
 perform pg_temp.rate('2031-01-01',null,h);
 if not palma_private.calc_can_finalize('synthetic-issue','2031-01-01','2031-03-31',clock_timestamp()) then raise exception 'Clean value blocked';end if;
 i:=pg_temp.issue('synthetic-late',h);
 if palma_private.calc_can_finalize('synthetic-issue','2031-01-01','2031-03-31',clock_timestamp()) then raise exception 'Faulty value still used';end if;
 perform pg_temp.decide(i,'use','2031-01-01');perform pg_temp.rate('2031-01-01',i,h);
 if not palma_private.calc_can_finalize('synthetic-issue','2031-01-01','2031-03-31',clock_timestamp()) then raise exception 'Decision had no effect';end if;
end$$;
do $$begin
 -- The two real entries.
 perform pg_temp.same('2024 note',(select concat_ws('|',issue_key,printed_from,effective_from,authority) from palma_private.calc_source_notes('ag.2003.shekel-interest','2024-01-01','2024-12-31',clock_timestamp())),'gazette-12290-period|2024-01-01|2024-04-01|person');
 perform pg_temp.same('2011 note',(select concat_ws('|',issue_key,details->>'gazette',details->>'enforcement',authority) from palma_private.calc_source_notes('ag.2003.shekel-interest','2011-01-01','2011-12-31',clock_timestamp())),'gazette-6197-shekel-2011|4.4|4.2|rule');
 perform pg_temp.same('no note without a fault',(select count(*)::text from palma_private.calc_source_notes('ag.2003.linked-interest','2011-01-01','2011-12-31',clock_timestamp())),'0');
end$$;
rollback;
