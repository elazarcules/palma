-- 3.2d: durable derived artifacts and bounded comparison jobs.
-- Trusted publisher/worker only; no original-byte retrieval or malware scanner bridge.
create table palma_private.extractions (
 version_id uuid primary key references public.document_versions(id),
 artifact_sha256 text not null check(artifact_sha256 ~ '^[0-9a-f]{64}$'),
 payload jsonb not null,
 created_at timestamptz not null default now()
);
create table palma_private.comparisons (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id),
 requester_id uuid not null references auth.users(id),
 old_version uuid not null references palma_private.extractions(version_id),
 new_version uuid not null references palma_private.extractions(version_id),
 state text not null default 'queued' check(state in ('queued','leased','completed','failed')),
 attempts integer not null default 0 check(attempts between 0 and 3),
 lease_token uuid,
 lease_until timestamptz,
 result jsonb,
 created_at timestamptz not null default now(),
 completed_at timestamptz,
 unique(requester_id,old_version,new_version),
 check(old_version<>new_version),
 check((state='leased')=(lease_token is not null and lease_until is not null)),
 check((state='completed')=(result is not null and completed_at is not null))
);
create index comparison_queue on palma_private.comparisons(state,created_at);
alter table palma_private.extractions enable row level security;
alter table palma_private.comparisons enable row level security;
revoke all on palma_private.extractions,palma_private.comparisons from public,anon,authenticated,service_role;

-- Explicit-user predicate is internal only. Used to recheck a requester's access
-- in the trusted worker context, where auth.uid() is not the requester.
create function palma_private.pipeline_can_read(p_user uuid,p_version uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(
 select 1 from public.document_versions v
 join public.resources r on r.workspace_id=v.workspace_id and r.id=v.document_id
 join public.memberships m on m.workspace_id=r.workspace_id and m.user_id=p_user
 join public.matter_participants p on p.workspace_id=r.workspace_id and p.matter_id=r.matter_id and p.user_id=p_user
 join auth.users u on u.id=p_user
 where v.id=p_version and v.state='ready' and r.kind='document'
 and m.active and u.email_confirmed_at is not null
 and not exists(select 1 from palma_private.matter_denials d where d.workspace_id=r.workspace_id and d.matter_id=r.matter_id and d.user_id=p_user)
 and not exists(select 1 from palma_private.resource_denials d where d.workspace_id=r.workspace_id and d.resource_id=r.id and d.user_id=p_user)
 )
$$;
create function palma_private.pipeline_manifest(p_version uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select case when count(*)=3 and count(*) filter(where d.policy_version='palma.integrity.v1')=3
 then jsonb_build_object('policy','palma.integrity.v1','source_bytes',v.expected_bytes,
 'digests',jsonb_object_agg(d.algorithm,d.digest)) else null end
 from public.document_versions v join public.document_version_digests d on d.version_id=v.id
 where v.id=p_version and v.state='ready' group by v.expected_bytes
$$;
revoke all on function palma_private.pipeline_can_read(uuid,uuid),palma_private.pipeline_manifest(uuid) from public,anon,authenticated,service_role;

-- Publisher must have run the isolated extractor on verified immutable original bytes.
-- Canonical artifact hash is supplied by trusted Python publisher, not recomputed in SQL.
create function public.palma_publish_extraction(p_version uuid,p_payload jsonb,p_artifact_sha256 text)
returns boolean language plpgsql security definer set search_path='' as $$
declare v public.document_versions%rowtype; expected jsonb; existing palma_private.extractions%rowtype;
begin
 select * into v from public.document_versions where id=p_version for update;
 if not found or v.state<>'ready' then raise exception 'Source unavailable' using errcode='22023'; end if;
 expected:=palma_private.pipeline_manifest(p_version);
 if expected is null or p_payload is null or octet_length(p_payload::text)>6291456
 or jsonb_typeof(p_payload) is distinct from 'object'
 or p_payload->>'schema' is distinct from 'palma.extraction.v2'
 or p_payload->'integrity' is distinct from expected
 or p_payload->>'source_sha256' is distinct from v.sha256
 or p_payload->'source_bytes' is distinct from to_jsonb(v.expected_bytes)
 or p_payload->>'mime' is distinct from v.mime_type
 or p_payload->'requires_review' is distinct from 'true'::jsonb
 or jsonb_typeof(p_payload->'blocks') is distinct from 'array'
 or p_artifact_sha256 is null or p_artifact_sha256 !~ '^[0-9a-f]{64}$'
 then raise exception 'Invalid extraction attestation' using errcode='22023'; end if;
 if jsonb_array_length(p_payload->'blocks')>10000 then raise exception 'Extraction exceeds block limit' using errcode='22023'; end if;
 select * into existing from palma_private.extractions where version_id=p_version;
 if found then
  if existing.artifact_sha256=p_artifact_sha256 and existing.payload=p_payload then return false; end if;
  raise exception 'Extraction immutable' using errcode='22023';
 end if;
 if not exists(select 1 from palma_private.document_jobs where version_id=p_version and kind='extract' and state='queued')
 then raise exception 'Extraction job unavailable' using errcode='22023'; end if;
 insert into palma_private.extractions(version_id,artifact_sha256,payload) values(p_version,p_artifact_sha256,p_payload);
 update palma_private.document_jobs set state='completed',finished_at=now() where version_id=p_version and kind='extract';
 insert into palma_private.outbox(workspace_id,action,object_id) values(v.workspace_id,'document.extraction.ready',p_version);
 return true;
end $$;

create function public.palma_get_extraction(p_version uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare x jsonb;
begin
 if not palma_private.pipeline_can_read(palma_private.actor(),p_version) then raise exception 'Access denied' using errcode='42501'; end if;
 select payload into x from palma_private.extractions where version_id=p_version;
 return x;
end $$;

create function public.palma_request_comparison(p_old uuid,p_new uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); w uuid; w2 uuid; j uuid;
begin
 if p_old is null or p_new is null or p_old=p_new then raise exception 'Distinct versions required' using errcode='22023'; end if;
 if not palma_private.pipeline_can_read(u,p_old) or not palma_private.pipeline_can_read(u,p_new)
 then raise exception 'Access denied' using errcode='42501'; end if;
 select workspace_id into w from public.document_versions where id=p_old;
 select workspace_id into w2 from public.document_versions where id=p_new;
 if w is distinct from w2 then raise exception 'Cross-workspace comparison disabled' using errcode='42501'; end if;
 if not exists(select 1 from palma_private.extractions where version_id=p_old)
 or not exists(select 1 from palma_private.extractions where version_id=p_new)
 then raise exception 'Extraction unavailable' using errcode='22023'; end if;
 insert into palma_private.comparisons(workspace_id,requester_id,old_version,new_version)
 values(w,u,p_old,p_new) on conflict(requester_id,old_version,new_version) do nothing returning id into j;
 if j is null then
  select id into j from palma_private.comparisons where requester_id=u and old_version=p_old and new_version=p_new;
 else
  perform palma_private.record_event(w,'document.comparison.requested',j);
 end if;
 return j;
end $$;

-- A claim is a short lease, not a durable service identity. Only trusted service_role.
-- SKIP LOCKED prevents simultaneous claims of the same live lease.
create function public.palma_claim_comparison()
returns jsonb language plpgsql security definer set search_path='' as $$
declare j palma_private.comparisons%rowtype; a palma_private.extractions%rowtype; b palma_private.extractions%rowtype;
begin
 update palma_private.comparisons set state='failed',lease_token=null,lease_until=null
 where state='leased' and lease_until<=clock_timestamp() and attempts>=3;
 select c.* into j from palma_private.comparisons c
 where (c.state='queued' or (c.state='leased' and c.lease_until<=clock_timestamp()))
 and c.attempts<3
 and palma_private.pipeline_can_read(c.requester_id,c.old_version)
 and palma_private.pipeline_can_read(c.requester_id,c.new_version)
 order by c.created_at,c.id limit 1 for update skip locked;
 if not found then return null; end if;
 update palma_private.comparisons set state='leased',attempts=attempts+1,lease_token=gen_random_uuid(),
 lease_until=clock_timestamp()+interval '5 minutes' where id=j.id returning * into j;
 select * into a from palma_private.extractions where version_id=j.old_version;
 select * into b from palma_private.extractions where version_id=j.new_version;
 return jsonb_build_object('job_id',j.id,'lease_token',j.lease_token,'lease_until',j.lease_until,
 'old_version',j.old_version,'new_version',j.new_version,
 'old_artifact_sha256',a.artifact_sha256,'new_artifact_sha256',b.artifact_sha256,
 'old',a.payload,'new',b.payload);
end $$;

create function public.palma_finish_comparison(p_job uuid,p_lease uuid,p_result jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare j palma_private.comparisons%rowtype; a palma_private.extractions%rowtype; b palma_private.extractions%rowtype;
begin
 select * into j from palma_private.comparisons where id=p_job for update;
 if not found or j.state<>'leased' or p_lease is null or j.lease_token is distinct from p_lease
 or j.lease_until<=clock_timestamp() then raise exception 'Lease unavailable' using errcode='42501'; end if;
 if not palma_private.pipeline_can_read(j.requester_id,j.old_version)
 or not palma_private.pipeline_can_read(j.requester_id,j.new_version)
 then raise exception 'Source access revoked' using errcode='42501'; end if;
 select * into a from palma_private.extractions where version_id=j.old_version;
 select * into b from palma_private.extractions where version_id=j.new_version;
 if p_result is null or octet_length(p_result::text)>12582912
 or p_result->>'schema' is distinct from 'palma.comparison.v1'
 or p_result->>'algorithm' is distinct from 'exact-token-sequencematcher-v1'
 or p_result->'requires_review' is distinct from 'true'::jsonb
 or p_result->'source_authenticity_verified' is distinct from 'false'::jsonb
 or jsonb_typeof(p_result->'edits') is distinct from 'array'
 or p_result->'old_source' is distinct from jsonb_build_object('integrity',a.payload->'integrity','mime',a.payload->'mime','artifact_sha256',a.artifact_sha256)
 or p_result->'new_source' is distinct from jsonb_build_object('integrity',b.payload->'integrity','mime',b.payload->'mime','artifact_sha256',b.artifact_sha256)
 then raise exception 'Invalid comparison attestation' using errcode='22023'; end if;
 update palma_private.comparisons set state='completed',lease_token=null,lease_until=null,result=p_result,completed_at=now() where id=j.id;
 insert into palma_private.outbox(workspace_id,action,object_id) values(j.workspace_id,'document.comparison.ready',j.id);
 return true;
end $$;

create function public.palma_get_comparison(p_job uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare j palma_private.comparisons%rowtype;
begin
 select * into j from palma_private.comparisons where id=p_job and requester_id=palma_private.actor();
 if not found or not palma_private.pipeline_can_read(j.requester_id,j.old_version)
 or not palma_private.pipeline_can_read(j.requester_id,j.new_version)
 then raise exception 'Access denied' using errcode='42501'; end if;
 return jsonb_build_object('id',j.id,'state',j.state,'old_version',j.old_version,'new_version',j.new_version,'result',j.result);
end $$;

revoke all on function public.palma_publish_extraction(uuid,jsonb,text),public.palma_claim_comparison(),
 public.palma_finish_comparison(uuid,uuid,jsonb),public.palma_get_extraction(uuid),
 public.palma_request_comparison(uuid,uuid),public.palma_get_comparison(uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.palma_publish_extraction(uuid,jsonb,text),public.palma_claim_comparison(),
 public.palma_finish_comparison(uuid,uuid,jsonb) to service_role;
grant execute on function public.palma_get_extraction(uuid),public.palma_request_comparison(uuid,uuid),
 public.palma_get_comparison(uuid) to authenticated;
