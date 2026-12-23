-- Synthetic provenance fixture; does not attest real original bytes or scan.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('30000000-0000-0000-0000-000000000001','pipeline-owner@example.invalid',now(),'authenticated','authenticated'),
 ('30000000-0000-0000-0000-000000000002','pipeline-outsider@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',now(),now()),
 ('90000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000002',now(),now());
create temp table pf(k text primary key,v text not null);
grant select,insert on pf to authenticated,service_role;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-0000-0000-000000000001","session_id":"90000000-0000-0000-0000-000000000001"}',true);
insert into pf values('w',public.palma_bootstrap_personal()::text);
insert into pf values('m',public.palma_create_matter((select v::uuid from pf where k='w'),'Synthetic matter')::text);
insert into pf values('d1',public.palma_create_resource((select v::uuid from pf where k='w'),(select v::uuid from pf where k='m'),'document','Old synthetic document')::text);
insert into pf values('d2',public.palma_create_resource((select v::uuid from pf where k='w'),(select v::uuid from pf where k='m'),'document','New synthetic document')::text);
insert into pf select 'v1',version_id::text from public.palma_reserve_version((select v::uuid from pf where k='w'),(select v::uuid from pf where k='d1'),'application/pdf',100);
insert into pf select 'v2',version_id::text from public.palma_reserve_version((select v::uuid from pf where k='w'),(select v::uuid from pf where k='d2'),'application/pdf',100);
reset role;
-- Synthetic quarantine; no object bytes.
update public.document_versions set state='quarantined',finalized_at=now() where id in (select v::uuid from pf where k in ('v1','v2'));
insert into palma_private.document_jobs(version_id,kind) select v::uuid,'scan' from pf where k in ('v1','v2');
set local role service_role;
select public.palma_record_scan_v2((select v::uuid from pf where k='v1'),true,repeat('a',64),repeat('b',128),repeat('c',128),100,'application/pdf');
select public.palma_record_scan_v2((select v::uuid from pf where k='v2'),true,repeat('d',64),repeat('e',128),repeat('f',128),100,'application/pdf');
reset role;
insert into pf select 'a1',jsonb_build_object('schema','palma.extraction.v2','integrity',palma_private.pipeline_manifest((select v::uuid from pf where k='v1')),'source_sha256',repeat('a',64),'source_bytes',100,'mime','application/pdf','requires_review',true,'blocks',jsonb_build_array(jsonb_build_object('page',1,'method','pdf_text','text','30 ימים')))::text;
insert into pf select 'a2',jsonb_build_object('schema','palma.extraction.v2','integrity',palma_private.pipeline_manifest((select v::uuid from pf where k='v2')),'source_sha256',repeat('d',64),'source_bytes',100,'mime','application/pdf','requires_review',true,'blocks',jsonb_build_array(jsonb_build_object('page',1,'method','pdf_text','text','14 ימים')))::text;
set local role authenticated;
do $$ begin
 begin
  perform public.palma_publish_extraction((select v::uuid from pf where k='v1'),(select v::jsonb from pf where k='a1'),repeat('1',64));
  raise exception 'user published extraction';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
do $$ begin
 begin
  perform public.palma_publish_extraction((select v::uuid from pf where k='v1'),(select v::jsonb from pf where k='a2'),repeat('1',64));
  raise exception 'wrong manifest accepted';
 exception when invalid_parameter_value then null; end;
 if not public.palma_publish_extraction((select v::uuid from pf where k='v1'),(select v::jsonb from pf where k='a1'),repeat('1',64)) then raise exception 'publish failed'; end if;
 if public.palma_publish_extraction((select v::uuid from pf where k='v1'),(select v::jsonb from pf where k='a1'),repeat('1',64)) then raise exception 'duplicate publish'; end if;
 begin
  perform public.palma_publish_extraction((select v::uuid from pf where k='v1'),(select v::jsonb from pf where k='a1'),repeat('3',64));
  raise exception 'mutable extraction';
 exception when invalid_parameter_value then null; end;
 if not public.palma_publish_extraction((select v::uuid from pf where k='v2'),(select v::jsonb from pf where k='a2'),repeat('2',64)) then raise exception 'second publish failed'; end if;
end $$;
reset role;
set local role authenticated;
-- Same fixture extraction, two claims: supported anchor and unresolved claim.
insert into pf values('review',public.palma_create_review_revision((select v::uuid from pf where k='w'),(select v::uuid from pf where k='v1'),'76000000-0000-0000-0000-000000000001',
 '[{"text":"תקופת הודעה 30 ימים","block":1,"quote":"30 ימים"},{"text":"הסכם מתחדש אוטומטית"}]'::jsonb)::text);
do $$ declare w uuid:=(select v::uuid from pf where k='w');source_version uuid:=(select pf.v::uuid from pf where k='v1');r uuid:=(select v::uuid from pf where k='review');h text; j jsonb;
begin
 j:=public.palma_get_review_revision(w,r);h:=j->>'artifact_sha256';
 if not exists(select 1 from jsonb_array_elements(public.palma_review_inbox(w)->'items') x where x->>'id'=r::text and x->>'status'='pending' and not (x ? 'claims')) then raise exception 'queue missing or disclosed content';end if;
 if j->>'origin'<>'manual_candidate' or j->'claims'->0 ? 'anchor' or j->'claims'->0->>'has_anchor'<>'true' then raise exception 'incorrect candidate disclosure';end if;
 begin perform public.palma_decide_review_claim(w,r,1,0,'accept',h);raise exception 'accept without source request';exception when invalid_parameter_value then null;end;
 j:=public.palma_get_review_anchor(w,r,1);
 if j->'anchor'->>'quote'<>'30 ימים' or j->'context'->>'text'<>'30 ימים' or (j->'context'->>'quote_start')::int<>1 then raise exception 'anchor context mismatch';end if;
 if public.palma_review_source_block(w,source_version,1)->>'text'<>'30 ימים' then raise exception 'block mismatch';end if;
 j:=public.palma_evidence_reader(w,source_version,'scan',1,1);
 if jsonb_array_length(j->'items')<>1 or j->'items'->0 ? 'text' then raise exception 'reader index disclosure';end if;
 j:=public.palma_evidence_reader(w,source_version,'read',1,4);
 if j->>'text'<>'ימים' or j->>'assurance'<>'extracted_text_not_original' or j->>'extraction_sha256'<>repeat('1',64) then raise exception 'reader text offset or binding';end if;
 begin perform public.palma_evidence_reader(w,source_version,'read',1,100);raise exception 'invalid offset';exception when invalid_parameter_value then null;end;
 if public.palma_create_review_revision(w,source_version,'76000000-0000-0000-0000-000000000001','[{"text":"תקופת הודעה 30 ימים","block":1,"quote":"30 ימים"},{"text":"הסכם מתחדש אוטומטית"}]'::jsonb)<>r then raise exception 'duplicate candidate';end if;
 begin perform public.palma_create_review_revision(w,source_version,gen_random_uuid(),'[{"text":"wrong","block":1,"quote":"60 ימים"}]');raise exception 'false anchor accepted';exception when invalid_parameter_value then null;end;
 begin perform public.palma_complete_review(w,r,h);raise exception 'unreviewed candidate approved';exception when invalid_parameter_value then null;end;
 begin perform public.palma_decide_review_claim(w,r,2,0,'accept',h);raise exception 'unanchored claim accepted';exception when invalid_parameter_value then null;end;
 if public.palma_decide_review_claim(w,r,1,0,'accept',h)<>1 then raise exception 'decision failed';end if;
 begin perform public.palma_decide_review_claim(w,r,1,0,'reject',h);raise exception 'stale decision accepted';exception when invalid_parameter_value then null;end;
 if public.palma_decide_review_claim(w,r,2,0,'needs_source',h)<>1 then raise exception 'decision failed';end if;
 if not exists(select 1 from jsonb_array_elements(public.palma_review_inbox(w)->'items') x where x->>'id'=r::text and x->>'status'='needs_revision' and (x->>'next_claim')::int=2) then raise exception 'queue decision missing';end if;
 begin perform public.palma_complete_review(w,r,h);raise exception 'unresolved claim approved';exception when invalid_parameter_value then null;end;
end $$;
-- Corrected immutable revision with the unsupported claim removed.
insert into pf values('review2',public.palma_create_review_revision((select v::uuid from pf where k='w'),(select v::uuid from pf where k='v1'),gen_random_uuid(),
 '[{"text":"תקופת הודעה 30 ימים","block":1,"quote":"30 ימים"}]'::jsonb,(select v::uuid from pf where k='review'))::text);
do $$ declare w uuid:=(select v::uuid from pf where k='w');r uuid:=(select v::uuid from pf where k='review2');h text;
begin
 h:=public.palma_get_review_revision(w,r)->>'artifact_sha256';
 if (public.palma_get_review_revision(w,(select v::uuid from pf where k='review'))->>'current')::boolean then raise exception 'superseded revision current';end if;
 perform public.palma_get_review_anchor(w,r,1);
 perform public.palma_decide_review_claim(w,r,1,0,'accept',h);
 begin perform public.palma_complete_review(w,r,repeat('0',64));raise exception 'wrong digest approved';exception when invalid_parameter_value then null;end;
 if not exists(select 1 from jsonb_array_elements(public.palma_review_inbox(w)->'items') x where x->>'id'=r::text and x->>'status'='ready_for_completion') then raise exception 'completion queue missing';end if;
 perform public.palma_complete_review(w,r,h);
 if exists(select 1 from jsonb_array_elements(public.palma_review_inbox(w)->'items') x where x->>'id' in (r::text,(select pf.v from pf where k='review'))) then raise exception 'completed or superseded review in queue';end if;
 if not (public.palma_get_review_revision(w,r)->>'approval_current')::boolean then raise exception 'approval missing';end if;
 if not exists(select 1 from jsonb_array_elements(public.palma_explore_case_activity(w,(select pf.v::uuid from pf where k='m'),'review')->'items') e where e->>'kind'='review.internal.completed') then raise exception 'review audit missing';end if;
 begin perform public.palma_decide_review_claim(w,r,1,1,'reject',h);raise exception 'approved review mutable';exception when invalid_parameter_value then null;end;
end $$;
-- New reserved version makes even an approved old candidate stale, conservatively.
select * from public.palma_reserve_version((select v::uuid from pf where k='w'),(select v::uuid from pf where k='d1'),'application/pdf',100);
do $$ declare w uuid:=(select v::uuid from pf where k='w');r uuid:=(select v::uuid from pf where k='review2');j jsonb;
begin
 j:=public.palma_get_review_revision(w,r);
 if (j->>'approval_current')::boolean or j->'approval'='null'::jsonb then raise exception 'historical approval missing or not stale';end if;
 if not exists(select 1 from jsonb_array_elements(public.palma_review_inbox(w)->'items') x where x->>'id'=r::text and x->>'status'='source_changed') then raise exception 'stale approval not surfaced';end if;
 begin perform public.palma_complete_review(w,r,j->>'artifact_sha256');raise exception 'stale approval allowed';exception when invalid_parameter_value then null;end;
end $$;
reset role;
insert into palma_private.resource_denials values((select v::uuid from pf where k='w'),(select v::uuid from pf where k='d1'),'30000000-0000-0000-0000-000000000001');
set local role authenticated;
do $$ begin
 begin perform public.palma_get_review_anchor((select v::uuid from pf where k='w'),(select v::uuid from pf where k='review2'),1);raise exception 'denied anchor disclosed';exception when insufficient_privilege then null;end;
 begin perform public.palma_get_review_revision((select v::uuid from pf where k='w'),(select v::uuid from pf where k='review2'));raise exception 'denied candidate disclosed';exception when insufficient_privilege then null;end;
 if jsonb_array_length(public.palma_explore_case_activity((select pf.v::uuid from pf where k='w'),(select pf.v::uuid from pf where k='m'),'review')->'items')<>0 then raise exception 'denied review audit leak';end if;
 if jsonb_array_length(public.palma_review_inbox((select v::uuid from pf where k='w'))->'items')<>0 then raise exception 'denied queue leak';end if;
 begin perform public.palma_evidence_reader((select v::uuid from pf where k='w'),(select v::uuid from pf where k='v1'),'read',1,1);raise exception 'denied reader leak';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-0000-0000-000000000002","session_id":"90000000-0000-0000-0000-000000000002"}',true);
do $$ begin
 begin perform public.palma_get_review_revision((select v::uuid from pf where k='w'),(select v::uuid from pf where k='review2'));raise exception 'outsider candidate';exception when insufficient_privilege then null;end;
 begin perform public.palma_review_inbox((select v::uuid from pf where k='w'));raise exception 'outsider queue';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin
 if (select count(*) from palma_private.review_decisions)<>3 or (select count(*) from palma_private.review_approvals)<>1 then raise exception 'history overwritten';end if;
end $$;
rollback;
