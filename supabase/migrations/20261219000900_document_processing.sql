-- Local reference: leased quarantine processing, atomic scan/extraction publication.
-- service_role is a trusted boundary; this does not prove malware detection.
alter table palma_private.document_jobs
 add column attempts integer not null default 0 check(attempts between 0 and 3),
 add column lease_token uuid,
 add column lease_until timestamptz,
 add constraint document_job_lease_shape check(
  (lease_token is null and lease_until is null) or
  (kind='scan' and state='queued' and lease_token is not null and lease_until is not null)
 );
create index document_scan_queue on palma_private.document_jobs(created_at,id)
 where kind='scan' and state='queued';

create function public.palma_claim_processing()
returns jsonb language plpgsql security definer set search_path='' as $$
declare j palma_private.document_jobs%rowtype; v public.document_versions%rowtype;
begin
 update palma_private.document_jobs
 set state='failed',finished_at=clock_timestamp(),lease_token=null,lease_until=null
 where kind='scan' and state='queued' and attempts>=3 and lease_until<=clock_timestamp();
 select q.* into j from palma_private.document_jobs q
 join public.document_versions d on d.id=q.version_id
 where q.kind='scan' and q.state='queued' and q.attempts<3 and d.state='quarantined'
 and (q.lease_until is null or q.lease_until<=clock_timestamp())
 order by q.created_at,q.id limit 1 for update of q skip locked;
 if not found then return null; end if;
 update palma_private.document_jobs set attempts=attempts+1,lease_token=gen_random_uuid(),
 lease_until=clock_timestamp()+interval '10 minutes' where id=j.id returning * into j;
 select * into strict v from public.document_versions where id=j.version_id;
 return jsonb_build_object('job_id',j.id,'lease_token',j.lease_token,'version_id',v.id,
 'workspace_id',v.workspace_id,'document_id',v.document_id,'object_path',v.object_path,
 'mime',v.mime_type,'bytes',v.expected_bytes);
end $$;

create function public.palma_finish_processing(p_job uuid,p_lease uuid,p_payload jsonb,p_artifact_sha256 text)
returns boolean language plpgsql security definer set search_path='' as $$
declare j palma_private.document_jobs%rowtype; v public.document_versions%rowtype; dig jsonb;
begin
 select * into j from palma_private.document_jobs where id=p_job for update;
 if not found or j.kind<>'scan' or j.state<>'queued' or p_lease is null
 or j.lease_token is distinct from p_lease or j.lease_until<=clock_timestamp()
 then raise exception 'Processing lease unavailable' using errcode='42501'; end if;
 select * into strict v from public.document_versions where id=j.version_id for update;
 if v.state<>'quarantined' then raise exception 'Source unavailable' using errcode='22023'; end if;
 if p_payload is null or octet_length(p_payload::text)>6291456
 or p_payload->>'schema' is distinct from 'palma.extraction.v2'
 or p_payload->>'mime' is distinct from v.mime_type
 or p_payload->'source_bytes' is distinct from to_jsonb(v.expected_bytes)
 or p_payload->'integrity'->>'policy' is distinct from 'palma.integrity.v1'
 then raise exception 'Invalid processing artifact' using errcode='22023'; end if;
 dig:=p_payload->'integrity'->'digests';
 -- Clear lease before the existing scan RPC transitions the scan job to completed.
 -- Both operations, including artifact validation and outbox, share this transaction.
 update palma_private.document_jobs set lease_token=null,lease_until=null where id=j.id;
 if not public.palma_record_scan_v2(v.id,true,dig->>'sha-256',dig->>'sha-512',dig->>'sha3-512',v.expected_bytes,v.mime_type)
 then raise exception 'Scan attestation failed' using errcode='22023'; end if;
 if not public.palma_publish_extraction(v.id,p_payload,p_artifact_sha256)
 then raise exception 'Extraction publication failed' using errcode='22023'; end if;
 return true;
end $$;

-- Release failed attempt. Exhaustion leaves original quarantined; never clean on error.
create function public.palma_fail_processing(p_job uuid,p_lease uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare j palma_private.document_jobs%rowtype;
begin
 select * into j from palma_private.document_jobs where id=p_job for update;
 if not found or j.kind<>'scan' or j.state<>'queued' or p_lease is null
 or j.lease_token is distinct from p_lease or j.lease_until<=clock_timestamp()
 then raise exception 'Processing lease unavailable' using errcode='42501'; end if;
 update palma_private.document_jobs set lease_token=null,lease_until=null,
 state=case when j.attempts>=3 then 'failed' else 'queued' end,
 finished_at=case when j.attempts>=3 then clock_timestamp() else null end where id=j.id;
 return true;
end $$;
revoke all on function public.palma_claim_processing(),public.palma_finish_processing(uuid,uuid,jsonb,text),
 public.palma_fail_processing(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_claim_processing(),public.palma_finish_processing(uuid,uuid,jsonb,text),
 public.palma_fail_processing(uuid,uuid) to service_role;
