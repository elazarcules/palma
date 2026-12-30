\set ON_ERROR_STOP on
begin;
create function pg_temp.same(name text,got text,want text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception '%: got % want %',name,got,want;end if;end$$;
create function pg_temp.seg(s text,f date,t date) returns text language sql as $$
 select string_agg(concat_ws('|',segment_from,trim_scale(value),state),' ; ' order by segment_from) from palma_private.calc_quarterly_segments(s,f,t,clock_timestamp())$$;
do $$begin
 perform pg_temp.same('rows',(select count(*)::text from palma_private.calc_rate_log where source='gazette'),'160');
 perform pg_temp.same('table rows',(select count(*)::text from palma_private.calc_rate_log where source='enforcement'),'90');
 perform pg_temp.same('all traceable',(select count(*)::text from palma_private.calc_rate_log where source='gazette' and(published_at is null or note !~ '^Yalkut HaPirsumim \d+$')),'0');
 -- Official values, read by hand from booklets 12625 and 12835.
 perform pg_temp.same('second half of 2024',pg_temp.seg('ag.2003.arrears','2024-07-01','2024-12-31'),'2024-07-01|9.26|published ; 2024-10-01|9.3|published');
 perform pg_temp.same('shekel 2025',pg_temp.seg('ag.shekel-interest','2025-04-01','2025-09-30'),'2025-04-01|6.49|published ; 2025-07-01|6.46|published');
 -- Read by hand from the Enforcement Authority table, pages 81, 82 and 87.
 perform pg_temp.same('2016 from the table',concat_ws(' / ',pg_temp.seg('ag.2003.shekel-interest','2016-01-01','2016-03-31'),pg_temp.seg('ag.2003.linked-interest','2016-01-01','2016-03-31'),pg_temp.seg('ag.2003.arrears','2016-01-01','2016-03-31')),
  '2016-01-01|2.1|published / 2016-01-01|1.1|published / 2016-01-01|7.6|published');
 -- The misprinted notice is used for the decided quarter, and its printed quarter is unchanged.
 perform pg_temp.same('decided quarter',pg_temp.seg('ag.2003.arrears','2024-01-01','2024-06-30'),'2024-01-01|8.61|published ; 2024-04-01|8.7|published');
 perform pg_temp.same('decided values',(select string_agg(trim_scale(value)::text,'/' order by series) from palma_private.calc_rate_log where valid_from='2024-04-01'),'8.7/2.2/6.21');
 -- Quarters without a confirmed source stay missing and block a final result.
 perform pg_temp.same('no source is missing',pg_temp.seg('ag.2003.linked-interest','2023-10-01','2023-12-31'),'2023-10-01|missing');
 if palma_private.calc_can_finalize('ag.2003.linked-interest','2023-07-01','2024-12-31',clock_timestamp()) then raise exception 'Final across a missing quarter';end if;
 if not palma_private.calc_can_finalize('ag.2003.linked-interest','2003-07-01','2020-12-31',clock_timestamp()) then raise exception 'Complete period blocked';end if;
 -- Repealed rates never reach 2025, and new rates never reach 2024.
 perform pg_temp.same('laws are separate',(select count(*)::text from palma_private.calc_rate_log where source in ('gazette','enforcement') and (series like 'ag.2003.%')=(valid_from>='2025-01-01')),'0');
 perform pg_temp.same('arrears identity',(select count(*)::text from palma_private.calc_rate_log a join palma_private.calc_rate_log l on l.valid_from=a.valid_from and l.series='ag.2003.linked-interest'
  where a.series='ag.2003.arrears' and a.value=l.value+6.5),'82');
end$$;
rollback;
