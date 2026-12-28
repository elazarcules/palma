-- Durable signing DRAFTS only. No send, prepare, proof minting, provider or completion.
-- Existing document ACLs remain authoritative. A draft never grants document access.
create table palma_private.sign_drafts (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 matter_id uuid not null,
 document_id uuid not null,
 source_version_id uuid not null references public.document_versions(id),
 document_sha256 text not null check(document_sha256 ~ '^[a-f0-9]{64}$'),
 creator uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 unique(workspace_id,matter_id,id),
 foreign key(workspace_id,matter_id) references public.matters(workspace_id,id),
 foreign key(workspace_id,document_id) references public.resources(workspace_id,id)
);
create table palma_private.sign_draft_versions (
 workspace_id uuid not null,matter_id uuid not null,draft_id uuid not null,
 revision integer not null check(revision between 1 and 1000000),
 operation_id uuid not null, actor uuid not null references auth.users(id),
 request jsonb not null,
 payload_text text not null check(octet_length(payload_text) between 1 and 131072),
 digest text not null check(digest=encode(sha256(convert_to(payload_text,'UTF8')),'hex')),
 created_at timestamptz not null default clock_timestamp(),
 primary key(draft_id,revision),unique(actor,operation_id),
 foreign key(workspace_id,matter_id,draft_id) references palma_private.sign_drafts(workspace_id,matter_id,id)
);
alter table palma_private.sign_drafts enable row level security;
alter table palma_private.sign_draft_versions enable row level security;
revoke all on palma_private.sign_drafts,palma_private.sign_draft_versions from public,anon,authenticated,service_role;
create function palma_private.sign_draft_immutable() returns trigger
language plpgsql set search_path='' as $immutable$
begin
 raise exception 'Immutable signing draft history' using errcode='55000';
end $immutable$;
revoke all on function palma_private.sign_draft_immutable() from public,anon,authenticated,service_role;
create trigger immutable before update or delete on palma_private.sign_drafts for each row execute function palma_private.sign_draft_immutable();
create trigger immutable before update or delete on palma_private.sign_draft_versions for each row execute function palma_private.sign_draft_immutable();

create function palma_private.sign_draft_access(w uuid,m uuid,v uuid) returns boolean
language sql stable security definer set search_path='' as $access$
 select exists(select 1 from public.document_versions d join public.resources r on r.workspace_id=d.workspace_id and r.id=d.document_id
 where d.id=v and d.workspace_id=w and r.matter_id=m and r.kind='document'
 and d.state='ready' and d.mime_type='application/pdf' and d.sha256 is not null
 and palma_private.can_read_document_bytes(w,r.id) and palma_private.can_share(w,r.id))
$access$;
revoke all on function palma_private.sign_draft_access(uuid,uuid,uuid) from public,anon,authenticated,service_role;

-- Bounded, provisional layout validation. Page count and PDF geometry are NOT attested.
-- Recipients must already be permitted internal matter participants; no grants are created.
create function palma_private.sign_validate_draft(w uuid,m uuid,d uuid,p jsonb) returns void
language plpgsql security definer set search_path='' as $validate$
declare r jsonb; f jsonb; rid uuid; principal uuid; ids uuid[]:='{}'; principals uuid[]:='{}'; field_ids uuid[]:='{}'; stages integer[]:='{}'; n integer; x integer; y integer; fw integer; fh integer;
begin
 if p is null or jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>100000
 or not (p ?& array['recipients','fields']) or (p-array['recipients','fields'])<>'{}'::jsonb
 or jsonb_typeof(p->'recipients') is distinct from 'array' or jsonb_typeof(p->'fields') is distinct from 'array'
 then raise exception 'Invalid draft payload' using errcode='22023';end if;
 if jsonb_array_length(p->'recipients') not between 1 and 50 or jsonb_array_length(p->'fields')>500
 then raise exception 'Draft limit exceeded' using errcode='22023';end if;
 for r in select value from jsonb_array_elements(p->'recipients') loop
  if jsonb_typeof(r) is distinct from 'object' or not(r ?& array['id','principalId','stage','profile']) or (r-array['id','principalId','stage','profile'])<>'{}'::jsonb
  or coalesce(r->>'id','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  or coalesce(r->>'principalId','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  or jsonb_typeof(r->'stage') is distinct from 'number' or coalesce(r->>'stage','') !~ '^[1-9][0-9]?$'
  or coalesce(r->>'profile','') not in ('electronic_intent','secured_personal','certified_personal')
  then raise exception 'Invalid recipient' using errcode='22023';end if;
  rid:=(r->>'id')::uuid;principal:=(r->>'principalId')::uuid;n:=(r->>'stage')::integer;
  if n>50 or rid=any(ids) or principal=any(principals) then raise exception 'Invalid recipient' using errcode='22023';end if;
  if not exists(select 1 from public.memberships a join public.matter_participants b using(workspace_id,user_id)
    where a.workspace_id=w and a.user_id=principal and a.active and b.matter_id=m
    and not exists(select 1 from palma_private.matter_denials z where z.workspace_id=w and z.matter_id=m and z.user_id=principal)
    and not exists(select 1 from palma_private.resource_denials z where z.workspace_id=w and z.resource_id=d and z.user_id=principal))
  then raise exception 'Recipient unavailable' using errcode='42501';end if;
  ids:=array_append(ids,rid);principals:=array_append(principals,principal);stages:=array_append(stages,n);
 end loop;
 if exists(select 1 from generate_series(1,(select max(s) from unnest(stages) s)) g where not(g=any(stages)))
 then raise exception 'Invalid stage order' using errcode='22023';end if;
 for f in select value from jsonb_array_elements(p->'fields') loop
  if jsonb_typeof(f) is distinct from 'object' or not(f ?& array['id','recipientId','page','x','y','width','height','type','required'])
  or (f-array['id','recipientId','page','x','y','width','height','type','required'])<>'{}'::jsonb
  or coalesce(f->>'id','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  or coalesce(f->>'recipientId','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  or coalesce(f->>'type','') not in ('signature','initials','text','date','checkbox')
  or jsonb_typeof(f->'required') is distinct from 'boolean'
  or exists(select 1 from unnest(array['page','x','y','width','height']) k where jsonb_typeof(f->k) is distinct from 'number' or coalesce(f->>k,'') !~ '^[0-9]{1,7}$')
  then raise exception 'Invalid field' using errcode='22023';end if;
  rid:=(f->>'id')::uuid;principal:=(f->>'recipientId')::uuid;n:=(f->>'page')::integer;
  x:=(f->>'x')::integer;y:=(f->>'y')::integer;fw:=(f->>'width')::integer;fh:=(f->>'height')::integer;
  if rid=any(field_ids) or not(principal=any(ids)) or n not between 1 and 10000
  or fw<1 or fh<1 or x+fw>1000000 or y+fh>1000000
  then raise exception 'Invalid field geometry' using errcode='22023';end if;
  field_ids:=array_append(field_ids,rid);
 end loop;
end $validate$;
revoke all on function palma_private.sign_validate_draft(uuid,uuid,uuid,jsonb) from public,anon,authenticated,service_role;

create function public.palma_sign_draft_save(p_workspace uuid,p_matter uuid,p_version uuid,p_draft uuid,p_operation uuid,p_expected integer,p_layout jsonb) returns jsonb
language plpgsql security definer set search_path='' as $save$
declare u uuid:=palma_private.actor(); v public.document_versions%rowtype; h palma_private.sign_drafts%rowtype; prior palma_private.sign_draft_versions%rowtype; a uuid; n integer; req jsonb; raw text; dg text;
begin
 if u is null or not palma_private.sign_draft_access(p_workspace,p_matter,p_version) then raise exception 'Access denied' using errcode='42501';end if;
 if p_operation is null or p_expected is null or p_expected not between 0 and 999999 or ((p_draft is null) is distinct from (p_expected=0))
 then raise exception 'Invalid draft revision' using errcode='22023';end if;
 -- Serialize all draft writes by the creator. No state transition beyond draft.
 perform pg_advisory_xact_lock(hashtextextended('palma.sign.draft.actor:'||u::text,0));
 select d.* into v from public.document_versions d join public.resources r on r.workspace_id=d.workspace_id and r.id=d.document_id
 where d.id=p_version and d.workspace_id=p_workspace and r.matter_id=p_matter and r.kind='document' and d.state='ready' and d.mime_type='application/pdf' for share of d,r;
 if not found or not palma_private.sign_draft_access(p_workspace,p_matter,p_version) or palma_private.actor() is distinct from u
 then raise exception 'Access denied' using errcode='42501';end if;
 perform palma_private.sign_validate_draft(p_workspace,p_matter,v.document_id,p_layout);
 req:=jsonb_build_object('workspace',p_workspace,'matter',p_matter,'sourceVersion',p_version,'draft',p_draft,'expected',p_expected,'layout',p_layout);
 select * into prior from palma_private.sign_draft_versions where actor=u and operation_id=p_operation;
 if found then
  if prior.request is distinct from req then raise exception 'Operation mismatch' using errcode='22023';end if;
  return jsonb_build_object('status','saved','draft',prior.draft_id,'revision',prior.revision,'draftDigest',prior.digest,'replayed',true,'signable',false);
 end if;
 if p_draft is null then
  insert into palma_private.sign_drafts(workspace_id,matter_id,document_id,source_version_id,document_sha256,creator)
  values(p_workspace,p_matter,v.document_id,v.id,v.sha256,u) returning id into a;n:=0;
 else
  select * into h from palma_private.sign_drafts where id=p_draft and workspace_id=p_workspace and matter_id=p_matter and creator=u and source_version_id=p_version and document_id=v.document_id and document_sha256=v.sha256;
  if not found then raise exception 'Access denied' using errcode='42501';end if;
  a:=h.id;select max(revision) into n from palma_private.sign_draft_versions where draft_id=a;
 end if;
 if n is distinct from p_expected then return jsonb_build_object('status','conflict','signable',false);end if;
 raw:=jsonb_build_object('schema','palma.sign.durable-draft.v1','draft',a,'workspace',p_workspace,'matter',p_matter,'document',v.document_id,'sourceVersion',v.id,'documentSha256',v.sha256,'revision',n+1,'layout',p_layout,'signable',false)::text;
 dg:=encode(sha256(convert_to(raw,'UTF8')),'hex');
 insert into palma_private.sign_draft_versions(workspace_id,matter_id,draft_id,revision,operation_id,actor,request,payload_text,digest)
 values(p_workspace,p_matter,a,n+1,p_operation,u,req,raw,dg);
 perform palma_private.record_event(p_workspace,'sign.draft.saved',a);
 return jsonb_build_object('status','saved','draft',a,'revision',n+1,'draftDigest',dg,'replayed',false,'signable',false);
end $save$;

create function public.palma_sign_draft_read(p_workspace uuid,p_matter uuid,p_draft uuid,p_revision integer default null) returns jsonb
language plpgsql stable security definer set search_path='' as $read$
declare h palma_private.sign_drafts%rowtype; v palma_private.sign_draft_versions%rowtype;
begin
 select * into h from palma_private.sign_drafts where id=p_draft and workspace_id=p_workspace and matter_id=p_matter and creator=palma_private.actor();
 if not found or not palma_private.sign_draft_access(p_workspace,p_matter,h.source_version_id)
 then raise exception 'Access denied' using errcode='42501';end if;
 select * into v from palma_private.sign_draft_versions where draft_id=h.id and (p_revision is null or revision=p_revision) order by revision desc limit 1;
 if not found then raise exception 'Draft revision unavailable' using errcode='42501';end if;
 return jsonb_build_object('status','saved','draft',h.id,'revision',v.revision,'draftDigest',v.digest,'payload',v.payload_text::jsonb,'signable',false);
end $read$;
revoke all on function public.palma_sign_draft_save(uuid,uuid,uuid,uuid,uuid,integer,jsonb),public.palma_sign_draft_read(uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.palma_sign_draft_save(uuid,uuid,uuid,uuid,uuid,integer,jsonb),public.palma_sign_draft_read(uuid,uuid,uuid,integer) to authenticated;
