-- Versioned integrity digests: no invented historical hashes, no silent downgrade.
create table public.document_version_digests (
 version_id uuid not null references public.document_versions(id),
 algorithm text not null check(algorithm in ('sha-256','sha-512','sha3-512')),
 digest text not null,
 policy_version text not null check(policy_version in ('legacy.sha256','palma.integrity.v1')),
 recorded_at timestamptz not null default now(),
 primary key(version_id,algorithm),
 check((algorithm='sha-256' and digest ~ '^[0-9a-f]{64}$')
 or (algorithm in ('sha-512','sha3-512') and digest ~ '^[0-9a-f]{128}$')),
 check(policy_version<>'legacy.sha256' or algorithm='sha-256')
);
alter table public.document_version_digests enable row level security;
revoke all on public.document_version_digests from public,anon,authenticated,service_role;
grant select on public.document_version_digests to authenticated;
create policy digest_participant_read on public.document_version_digests for select to authenticated
using(exists(select 1 from public.document_versions v where v.id=version_id
 and palma_private.can_read_document_bytes(v.workspace_id,v.document_id)));
-- Historical rows retain their original evidence, not a new assertion about the bytes.
insert into public.document_version_digests(version_id,algorithm,digest,policy_version)
select id,'sha-256',sha256,'legacy.sha256' from public.document_versions
where state='ready' and sha256 is not null;

-- Old RPC remains internal, not callable with the service role.
revoke all on function public.palma_record_scan(uuid,boolean,text,bigint,text)
from public,anon,authenticated,service_role;

create function public.palma_record_scan_v2(p_version uuid,p_clean boolean,
 p_sha256 text,p_sha512 text,p_sha3_512 text,p_bytes bigint,p_mime text)
returns boolean language plpgsql security definer set search_path='' as $$
declare ok boolean;
begin
 if p_clean is null then raise exception 'Scan result required' using errcode='22023'; end if;
 if p_clean and (p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$'
 or p_sha512 is null or p_sha512 !~ '^[0-9a-f]{128}$'
 or p_sha3_512 is null or p_sha3_512 !~ '^[0-9a-f]{128}$')
 then raise exception 'All integrity digests required' using errcode='22023'; end if;
 ok:=public.palma_record_scan(p_version,p_clean,p_sha256,p_bytes,p_mime);
 if ok then
 insert into public.document_version_digests(version_id,algorithm,digest,policy_version)
 values(p_version,'sha-256',p_sha256,'palma.integrity.v1'),
 (p_version,'sha-512',p_sha512,'palma.integrity.v1'),
 (p_version,'sha3-512',p_sha3_512,'palma.integrity.v1');
 end if;
 return ok;
end $$;
revoke all on function public.palma_record_scan_v2(uuid,boolean,text,text,text,bigint,text) from public,anon,authenticated;
grant execute on function public.palma_record_scan_v2(uuid,boolean,text,text,text,bigint,text) to service_role;
