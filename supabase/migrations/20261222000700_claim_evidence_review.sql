-- P0: immutable, user-authored candidate revisions; no model execution or external action.
-- Review applies to extracted text, NOT verified original/legal truth.
create table palma_private.review_revisions(
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null, matter_id uuid not null, document_id uuid not null,
 version_id uuid not null references public.document_versions(id),
 actor uuid not null references auth.users(id),
 request_id uuid not null,
 previous_id uuid unique references palma_private.review_revisions(id),
 extraction_sha256 text not null check(extraction_sha256 ~ '^[0-9a-f]{64}$'),
 artifact_sha256 text not null check(artifact_sha256 ~ '^[0-9a-f]{64}$'),
 claims jsonb not null check(jsonb_typeof(claims)='array' and jsonb_array_length(claims) between 1 and 8),
 created_at timestamptz not null default clock_timestamp(),
 unique(actor,request_id),
 foreign key(workspace_id,matter_id) references public.matters(workspace_id,id),
 foreign key(workspace_id,document_id) references public.resources(workspace_id,id)
);
create index review_revision_source_idx on palma_private.review_revisions(actor,workspace_id,version_id,created_at desc);
create table palma_private.review_decisions(
 id uuid primary key default gen_random_uuid(),
 revision_id uuid not null references palma_private.review_revisions(id),
 claim_no integer not null check(claim_no between 1 and 8),
 seq integer not null check(seq between 1 and 100),
 actor uuid not null references auth.users(id),
 session_id uuid not null,
 decision text not null check(decision in ('accept','correct','reject','needs_source','defer')),
 created_at timestamptz not null default clock_timestamp(),
 unique(revision_id,claim_no,seq)
);
-- A server-observed source request in this session; never proof of reading.
create table palma_private.review_source_views(
 revision_id uuid not null references palma_private.review_revisions(id),
 claim_no integer not null check(claim_no between 1 and 8),
 actor uuid not null references auth.users(id),
 session_id uuid not null,
 opened_at timestamptz not null default clock_timestamp(),
 primary key(revision_id,claim_no,session_id)
);
create table palma_private.review_approvals(
 revision_id uuid primary key references palma_private.review_revisions(id),
 actor uuid not null references auth.users(id),
 session_id uuid not null,
 artifact_sha256 text not null check(artifact_sha256 ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default clock_timestamp()
);
do $$ declare t text;begin
 foreach t in array array['review_revisions','review_decisions','review_approvals','review_source_views'] loop
 execute format('alter table palma_private.%I enable row level security',t);
 execute format('revoke all on palma_private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;

-- Own candidate only, current participant and current document byte permission.
-- No generic manager bypass. Review eligibility is not a verified bar licence.
create function palma_private.review_allowed(w uuid,d uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select palma_private.can_read_document_bytes(w,d) and exists(
 select 1 from public.memberships m where m.workspace_id=w and m.user_id=palma_private.actor()
 and m.active and m.role in ('owner','admin','lawyer'))
$$;
create function palma_private.review_is_current(r palma_private.review_revisions)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.document_versions v join palma_private.extractions e on e.version_id=v.id
 where v.id=r.version_id and v.workspace_id=r.workspace_id and v.document_id=r.document_id and v.state='ready'
 and e.artifact_sha256=r.extraction_sha256 and palma_private.pipeline_manifest(v.id) is not null
 and not exists(select 1 from public.document_versions n where n.document_id=v.document_id and n.version_no>v.version_no))
 and not exists(select 1 from palma_private.review_revisions n where n.previous_id=r.id)
$$;
revoke all on function palma_private.review_allowed(uuid,uuid),palma_private.review_is_current(palma_private.review_revisions) from public,anon,authenticated,service_role;

-- Obtain a bounded preview of one extracted block. Ordinals are 1-based.
create function public.palma_review_source_block(p_workspace uuid,p_version uuid,p_block integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v public.document_versions%rowtype; e palma_private.extractions%rowtype; x jsonb; s text;
begin
 select * into v from public.document_versions where id=p_version and workspace_id=p_workspace and state='ready';
 if not found or not palma_private.review_allowed(p_workspace,v.document_id) then raise exception 'Access denied' using errcode='42501';end if;
 select * into e from palma_private.extractions where version_id=v.id;
 if not found or palma_private.pipeline_manifest(v.id) is null then raise exception 'Source unavailable' using errcode='22023';end if;
 if p_block is null or p_block<1 or p_block>jsonb_array_length(e.payload->'blocks') then raise exception 'Block unavailable' using errcode='22023';end if;
 x:=e.payload->'blocks'->(p_block-1);s:=x->>'text';
 if jsonb_typeof(x->'text') is distinct from 'string' then raise exception 'Block unavailable' using errcode='22023';end if;
 return jsonb_build_object('version',v.id,'block',p_block,'count',jsonb_array_length(e.payload->'blocks'),
 'page',x->'page','paragraph',x->'paragraph','method',x->'method','text',left(s,4000),'truncated',length(s)>4000,
 'assurance','extracted_text_not_original');
end $$;

-- Exact quote must occur once in the specified immutable extraction block.
-- Do not accept claimed coordinates, hashes, model provenance or source IDs from the browser.
create function public.palma_create_review_revision(p_workspace uuid,p_version uuid,p_request uuid,p_claims jsonb,p_previous uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();v public.document_versions%rowtype;e palma_private.extractions%rowtype;
 prev palma_private.review_revisions%rowtype;old palma_private.review_revisions%rowtype;
 x jsonb;block jsonb; built jsonb:='[]';anchor jsonb; t text;q text;s text;b integer;pos integer; n integer:=0; h text; rid uuid;
begin
 select * into v from public.document_versions where id=p_version and workspace_id=p_workspace and state='ready';
 if u is null or not found or not palma_private.review_allowed(p_workspace,v.document_id) then raise exception 'Access denied' using errcode='42501';end if;
 -- Serialize revision creation with reserve_version on the source document.
 perform 1 from public.resources where workspace_id=p_workspace and id=v.document_id for update;
 if not palma_private.review_allowed(p_workspace,v.document_id) then raise exception 'Access denied' using errcode='42501';end if;
 select * into e from palma_private.extractions where version_id=v.id;
 if not found or palma_private.pipeline_manifest(v.id) is null then raise exception 'Source unavailable' using errcode='22023';end if;
 if p_request is null or p_claims is null or jsonb_typeof(p_claims) is distinct from 'array' then raise exception 'Invalid candidate' using errcode='22023';end if;
 if jsonb_array_length(p_claims) not between 1 and 8 or octet_length(p_claims::text)>16000 then raise exception 'Invalid candidate' using errcode='22023';end if;
 for x in select value from jsonb_array_elements(p_claims) loop
  n:=n+1;anchor:=null;
  if jsonb_typeof(x) is distinct from 'object' or jsonb_typeof(x->'text') is distinct from 'string' then raise exception 'Invalid claim' using errcode='22023';end if;
  t:=btrim(x->>'text');
  if length(t) not between 1 and 1000 then raise exception 'Invalid claim' using errcode='22023';end if;
  if x->>'block' is not null or x->>'quote' is not null then
   if jsonb_typeof(x->'block') is distinct from 'number' or (x->>'block') !~ '^[1-9][0-9]{0,4}$'
    or jsonb_typeof(x->'quote') is distinct from 'string' then raise exception 'Invalid anchor' using errcode='22023';end if;
   b:=(x->>'block')::integer;q:=x->>'quote';
   if length(q) not between 1 and 500 or length(btrim(q))=0 or b>jsonb_array_length(e.payload->'blocks') then raise exception 'Invalid anchor' using errcode='22023';end if;
   block:=e.payload->'blocks'->(b-1);s:=block->>'text';
   if jsonb_typeof(block->'text') is distinct from 'string' then raise exception 'Invalid source block' using errcode='22023';end if;
   pos:=strpos(s,q);
   if pos=0 or strpos(substring(s from pos+1),q)>0 then raise exception 'Quote missing or ambiguous' using errcode='22023';end if;
   anchor:=jsonb_build_object('block',b,'start_char',pos,'length',length(q),'quote',q,
    'quote_sha256',encode(extensions.digest(convert_to(q,'UTF8'),'sha256'),'hex'),'page',block->'page','paragraph',block->'paragraph','method',block->'method');
  end if;
  built:=built||jsonb_build_array(jsonb_build_object('number',n,'text',t,'anchor',anchor));
 end loop;
 h:=encode(extensions.digest(convert_to(jsonb_build_object('schema','palma.review.v1','workspace',p_workspace,'version',v.id,'extraction',e.artifact_sha256,'origin','manual_candidate','claims',built)::text,'UTF8'),'sha256'),'hex');
 perform pg_advisory_xact_lock(hashtextextended(u::text,328));
 select * into old from palma_private.review_revisions where actor=u and request_id=p_request;
 if found then
  if old.workspace_id is distinct from p_workspace or old.version_id is distinct from p_version or old.previous_id is distinct from p_previous or old.artifact_sha256 is distinct from h then raise exception 'Request conflict' using errcode='22023';end if;
  return old.id;
 end if;
 if exists(select 1 from public.document_versions z where z.document_id=v.document_id and z.version_no>v.version_no) then raise exception 'Source no longer current' using errcode='22023';end if;
 if p_previous is not null then
  select * into prev from palma_private.review_revisions where id=p_previous and actor=u and workspace_id=p_workspace and document_id=v.document_id for update;
  if not found or exists(select 1 from palma_private.review_revisions where previous_id=p_previous) then raise exception 'Previous revision unavailable' using errcode='22023';end if;
 end if;
 if (select count(*) from palma_private.review_revisions r where r.actor=u and r.created_at>clock_timestamp()-interval '1 hour')>=30 then raise exception 'Review rate limit' using errcode='22023';end if;
 insert into palma_private.review_revisions(workspace_id,matter_id,document_id,version_id,actor,request_id,previous_id,extraction_sha256,artifact_sha256,claims)
 select p_workspace,r.matter_id,v.document_id,v.id,u,p_request,p_previous,e.artifact_sha256,h,built from public.resources r where r.id=v.document_id and r.workspace_id=p_workspace returning id into rid;
 perform palma_private.record_event(p_workspace,'review.candidate.created',rid);
 return rid;
end $$;

create function public.palma_list_review_revisions(p_workspace uuid,p_version uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v public.document_versions%rowtype;u uuid:=palma_private.actor();result jsonb;
begin
 select * into v from public.document_versions where id=p_version and workspace_id=p_workspace;
 if u is null or not found or not palma_private.review_allowed(p_workspace,v.document_id) then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id desc),'[]') into result from
 (select r.id,r.created_at,r.artifact_sha256,r.previous_id,palma_private.review_is_current(r) as current,
 exists(select 1 from palma_private.review_approvals a where a.revision_id=r.id) as previously_approved
 from palma_private.review_revisions r where r.workspace_id=p_workspace and r.version_id=p_version and r.actor=u order by r.created_at desc,r.id desc limit 30) q;
 return result;
end $$;

create function public.palma_get_review_revision(p_workspace uuid,p_revision uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r palma_private.review_revisions%rowtype;u uuid:=palma_private.actor();ds jsonb;ap jsonb;cur boolean;
begin
 select * into r from palma_private.review_revisions where id=p_revision and workspace_id=p_workspace and actor=u;
 if not found or not palma_private.review_allowed(p_workspace,r.document_id) then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by claim_no),'[]') into ds from
 (select distinct on (d.claim_no) d.claim_no,d.seq,d.decision,d.created_at from palma_private.review_decisions d where d.revision_id=r.id order by d.claim_no,d.seq desc) q;
 select jsonb_build_object('at',a.created_at,'artifact_sha256',a.artifact_sha256) into ap from palma_private.review_approvals a where a.revision_id=r.id;
 cur:=palma_private.review_is_current(r);
 -- Don't send the quote until an explicit source read; no hidden anchor content in DOM.
 return jsonb_build_object('id',r.id,'version',r.version_id,'origin','manual_candidate','artifact_sha256',r.artifact_sha256,
 'current',cur,'approval',ap,'approval_current',cur and ap is not null,'decisions',ds,
 'claims',(select jsonb_agg(jsonb_build_object('number',c->'number','text',c->'text','has_anchor',jsonb_typeof(c->'anchor')='object') order by (c->>'number')::int) from jsonb_array_elements(r.claims)c));
end $$;

create function public.palma_get_review_anchor(p_workspace uuid,p_revision uuid,p_claim integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r palma_private.review_revisions%rowtype; a jsonb; block_text text; start_at integer; context_start integer; excerpt text;
begin
 select * into r from palma_private.review_revisions where id=p_revision and workspace_id=p_workspace and actor=palma_private.actor();
 if not found or not palma_private.review_allowed(p_workspace,r.document_id) then raise exception 'Access denied' using errcode='42501';end if;
 if p_claim is null or p_claim not between 1 and jsonb_array_length(r.claims) then raise exception 'Claim unavailable' using errcode='22023';end if;
 a:=r.claims->(p_claim-1)->'anchor';
 if jsonb_typeof(a)='object' then
  select e.payload->'blocks'->((a->>'block')::int-1)->>'text' into block_text
  from palma_private.extractions e where e.version_id=r.version_id and e.artifact_sha256=r.extraction_sha256;
  start_at:=(a->>'start_char')::int;
  if block_text is null or substring(block_text from start_at for (a->>'length')::int) is distinct from a->>'quote' then raise exception 'Anchor unavailable' using errcode='22023';end if;
  context_start:=greatest(1,start_at-500);
  excerpt:=substring(block_text from context_start for (a->>'length')::int+1000);
  insert into palma_private.review_source_views(revision_id,claim_no,actor,session_id)
  values(r.id,p_claim,palma_private.actor(),(auth.jwt()->>'session_id')::uuid)
  on conflict do nothing;
 end if;
 perform palma_private.record_event(p_workspace,'review.source.opened',r.id);
 return jsonb_build_object('revision',r.id,'claim',p_claim,'version',r.version_id,'anchor',a,'context',case when excerpt is not null then jsonb_build_object('text',excerpt,'start_char',context_start,'quote_start',start_at-context_start+1,'quote_length',(a->>'length')::int,'before_truncated',context_start>1,'after_truncated',context_start+length(excerpt)-1<length(block_text)) else null end,'assurance','extracted_text_not_original');
end $$;

create function public.palma_decide_review_claim(p_workspace uuid,p_revision uuid,p_claim integer,p_expected_seq integer,p_decision text,p_digest text)
returns integer language plpgsql security definer set search_path='' as $$
declare r palma_private.review_revisions%rowtype;u uuid:=palma_private.actor();n integer;
begin
 -- Always lock source document before candidate to avoid inverse lock ordering with creation.
 select * into r from palma_private.review_revisions where id=p_revision and workspace_id=p_workspace and actor=u;
 if not found or not palma_private.review_allowed(p_workspace,r.document_id) then raise exception 'Access denied' using errcode='42501';end if;
 perform 1 from public.resources where id=r.document_id and workspace_id=p_workspace for update;
 select * into r from palma_private.review_revisions where id=p_revision for update;
 if not palma_private.review_allowed(p_workspace,r.document_id) then raise exception 'Access denied' using errcode='42501';end if;
 if p_digest is distinct from r.artifact_sha256 or not palma_private.review_is_current(r) or exists(select 1 from palma_private.review_approvals a where a.revision_id=r.id) then raise exception 'Revision not editable' using errcode='22023';end if;
 if p_claim is null or p_claim not between 1 and jsonb_array_length(r.claims) or p_decision is null or p_decision not in ('accept','correct','reject','needs_source','defer') then raise exception 'Invalid decision' using errcode='22023';end if;
 if p_decision='accept' and jsonb_typeof(r.claims->(p_claim-1)->'anchor') is distinct from 'object' then raise exception 'Source required' using errcode='22023';end if;
 if p_decision='accept' and not exists(select 1 from palma_private.review_source_views v where v.revision_id=r.id and v.claim_no=p_claim and v.actor=u and v.session_id=(auth.jwt()->>'session_id')::uuid)
 then raise exception 'Open the source before accepting' using errcode='22023';end if;
 select coalesce(max(seq),0) into n from palma_private.review_decisions d where d.revision_id=r.id and d.claim_no=p_claim;
 if p_expected_seq is distinct from n or n>=100 then raise exception 'Review conflict' using errcode='22023';end if;
 insert into palma_private.review_decisions(revision_id,claim_no,seq,actor,session_id,decision) values(r.id,p_claim,n+1,u,(auth.jwt()->>'session_id')::uuid,p_decision);
 perform palma_private.record_event(p_workspace,'review.claim.decided',r.id);
 return n+1;
end $$;

create function public.palma_complete_review(p_workspace uuid,p_revision uuid,p_digest text)
returns uuid language plpgsql security definer set search_path='' as $$
declare r palma_private.review_revisions%rowtype;u uuid:=palma_private.actor();n integer;
begin
 select * into r from palma_private.review_revisions where id=p_revision and workspace_id=p_workspace and actor=u;
 if not found or not palma_private.review_allowed(p_workspace,r.document_id) then raise exception 'Access denied' using errcode='42501';end if;
 perform 1 from public.resources where id=r.document_id and workspace_id=p_workspace for update;
 select * into r from palma_private.review_revisions where id=p_revision for update;
 if not palma_private.review_allowed(p_workspace,r.document_id) then raise exception 'Access denied' using errcode='42501';end if;
 if p_digest is distinct from r.artifact_sha256 or not palma_private.review_is_current(r) then raise exception 'Revision stale' using errcode='22023';end if;
 if exists(select 1 from palma_private.review_approvals a where a.revision_id=r.id) then return r.id;end if;
 select count(*) into n from (select distinct on (d.claim_no) d.decision from palma_private.review_decisions d where d.revision_id=r.id order by d.claim_no,d.seq desc) q where q.decision='accept';
 if n<>jsonb_array_length(r.claims) then raise exception 'Unresolved claims' using errcode='22023';end if;
 insert into palma_private.review_approvals(revision_id,actor,session_id,artifact_sha256) values(r.id,u,(auth.jwt()->>'session_id')::uuid,r.artifact_sha256);
 perform palma_private.record_event(p_workspace,'review.internal.completed',r.id);
 return r.id;
end $$;
revoke all on function public.palma_review_source_block(uuid,uuid,integer),public.palma_create_review_revision(uuid,uuid,uuid,jsonb,uuid),public.palma_list_review_revisions(uuid,uuid),public.palma_get_review_revision(uuid,uuid),public.palma_get_review_anchor(uuid,uuid,integer),public.palma_decide_review_claim(uuid,uuid,integer,integer,text,text),public.palma_complete_review(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.palma_review_source_block(uuid,uuid,integer),public.palma_create_review_revision(uuid,uuid,uuid,jsonb,uuid),public.palma_list_review_revisions(uuid,uuid),public.palma_get_review_revision(uuid,uuid),public.palma_get_review_anchor(uuid,uuid,integer),public.palma_decide_review_claim(uuid,uuid,integer,integer,text,text),public.palma_complete_review(uuid,uuid,text) to authenticated;

-- Extend the existing case audit projection, not a second ledger. Own review events only.
alter table palma_private.audit_access_events drop constraint audit_access_events_category_check;
alter table palma_private.audit_access_events add constraint audit_access_events_category_check check(category in ('all','capture','export','tasks','resources','review'));
create or replace function public.palma_explore_case_activity(p_workspace uuid,p_matter uuid,p_category text default 'all',
 p_before timestamptz default null,p_before_id text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); reviewer boolean; result jsonb; n int; next_cursor jsonb;
begin
 if u is null or not palma_private.is_participant(p_workspace,p_matter) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_category is null or p_category not in ('all','capture','export','tasks','resources','review')
 or (p_before is null)<>(p_before_id is null)
 or (p_before_id is not null and (length(p_before_id)>64 or p_before_id !~ '^(capture:[0-9a-f-]{36}|core:[0-9]{1,20})$'))
 then raise exception 'Invalid audit filter or cursor' using errcode='22023'; end if;
 select exists(select 1 from palma_private.professional_auditors a where a.workspace_id=p_workspace and a.matter_id=p_matter and a.user_id=u) into reviewer;
 -- A page read is a privacy-sensitive action, not a productivity measure.
 perform pg_advisory_xact_lock(hashtextextended(u::text,320));
 if (select count(*) from palma_private.audit_access_events a where a.actor=u and a.received_at>clock_timestamp()-interval '1 minute')>=120
 then raise exception 'Audit read rate limit' using errcode='22023'; end if;
 with candidates as (
  select 'capture:'||e.id::text id,e.actor,e.kind,e.source,e.received_at,e.content_sha256,e.reported_at,
   case when e.kind='capture.reported' then 'capture' else 'export' end category
  from palma_private.professional_events e where e.workspace_id=p_workspace and e.matter_id=p_matter and (reviewer or e.actor=u)
  union all
  select 'core:'||a.id::text,a.actor,a.action,'server',a.created_at,null::text,null::timestamptz,
   case when a.action='resource.created' then 'resources' else 'tasks' end
  from palma_private.audit_events a join public.resources r on r.workspace_id=a.workspace_id and r.id=a.object_id
  where a.workspace_id=p_workspace and r.matter_id=p_matter and (reviewer or a.actor=u)
  and a.action in ('resource.created','task.completed','task.completion_undone','task.completion_redone')
  and palma_private.can_resource(p_workspace,r.id,'read')
  union all
  -- Own review actions only. A case auditor is not automatically a reviewer.
  select 'core:'||a.id::text,a.actor,a.action,'server',a.created_at,null::text,null::timestamptz,'review'
  from palma_private.audit_events a join palma_private.review_revisions rr on rr.workspace_id=a.workspace_id and rr.id=a.object_id
  where a.workspace_id=p_workspace and rr.matter_id=p_matter and rr.actor=u and a.actor=u
  and a.action in ('review.candidate.created','review.source.opened','review.claim.decided','review.internal.completed')
  and palma_private.review_allowed(p_workspace,rr.document_id)
 ), page as (
  select * from candidates q where (p_category='all' or q.category=p_category)
  and (p_before is null or (q.received_at,q.id)<(p_before,p_before_id))
  order by q.received_at desc,q.id desc limit 51
 )
 select coalesce(jsonb_agg(to_jsonb(page) order by received_at desc,id desc),'[]'::jsonb) into result from page;
 n:=jsonb_array_length(result);
 if n>50 then
  next_cursor:=jsonb_build_object('at',result->49->'received_at','id',result->49->'id');
  result:=result-50;n:=50;
 end if;
 insert into palma_private.audit_access_events(workspace_id,matter_id,actor,session_id,category,returned_count)
 values(p_workspace,p_matter,u,(auth.jwt()->>'session_id')::uuid,p_category,n);
 return jsonb_build_object('items',result,'next',next_cursor);
end $$;
