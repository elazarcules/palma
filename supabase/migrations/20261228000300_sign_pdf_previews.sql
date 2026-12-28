-- Local synthetic preview cache. No original export, signing or browser publication.
create table palma_private.sign_pdf_previews (
 version_id uuid not null references public.document_versions(id),
 page integer not null check(page between 1 and 20),
 metadata jsonb not null,
 png bytea not null check(octet_length(png) between 33 and 8388608),
 png_sha256 text not null check(png_sha256=encode(sha256(png),'hex')),
 created_at timestamptz not null default clock_timestamp(),
 primary key(version_id,page)
);
alter table palma_private.sign_pdf_previews enable row level security;
revoke all on palma_private.sign_pdf_previews from public,anon,authenticated,service_role;

-- Trusted local operator only. The manifest comes from stored source attestation.
create function public.palma_sign_preview_source(p_version uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $source$
declare v public.document_versions%rowtype; m jsonb;
begin
 select * into v from public.document_versions where id=p_version and state='ready' and mime_type='application/pdf';
 if not found then raise exception 'Source unavailable' using errcode='22023';end if;
 m:=palma_private.pipeline_manifest(v.id);
 if m is null or m->'digests'->>'sha-256' is distinct from v.sha256 then
 raise exception 'Source unavailable' using errcode='22023';end if;
 return jsonb_build_object('version',v.id,'integrity',m);
end $source$;

create function public.palma_sign_preview_publish(p_version uuid,p_page integer,p_metadata jsonb,p_png_base64 text) returns boolean
language plpgsql security definer set search_path='' as $publish$
declare v public.document_versions%rowtype; m jsonb; raw bytea; width integer; height integer; count_pages integer; r jsonb; old palma_private.sign_pdf_previews%rowtype;
begin
 select * into v from public.document_versions where id=p_version and state='ready' and mime_type='application/pdf' for update;
 if not found then raise exception 'Source unavailable' using errcode='22023';end if;
 m:=palma_private.pipeline_manifest(v.id);
 if m is null or m->'digests'->>'sha-256' is distinct from v.sha256
 or p_page is null or p_page not between 1 and 20
 or p_metadata is null or octet_length(p_metadata::text)>32768
 or p_metadata->>'schema' is distinct from 'palma.pdf.preview.v1'
 or p_metadata->'sourceIntegrity' is distinct from m
 or p_metadata->'renderedPage' is distinct from to_jsonb(p_page)
 or p_metadata->'signable' is distinct from 'false'::jsonb
 or p_metadata->>'coordinateSpace' is distinct from 'display-crop-top-left-normalized'
 or p_metadata->>'geometryUnits' is distinct from 'poppler-rounded-hundredths-not-user-space-attestation'
 or coalesce(p_metadata->>'previewSha256','') !~ '^[0-9a-f]{64}$'
 or jsonb_typeof(p_metadata->'pageCount') is distinct from 'number'
 or coalesce(p_metadata->>'pageCount','') !~ '^[1-9][0-9]?$'
 or jsonb_typeof(p_metadata->'pages') is distinct from 'array'
 or p_png_base64 is null or length(p_png_base64)>11184812
 then raise exception 'Invalid preview attestation' using errcode='22023';end if;
 count_pages:=(p_metadata->>'pageCount')::integer;
 if count_pages>20 or p_page>count_pages or jsonb_array_length(p_metadata->'pages')<>count_pages
 or exists(select 1 from jsonb_array_elements(p_metadata->'pages') with ordinality as x(item,n)
 where x.item->'page' is distinct from to_jsonb(x.n) or coalesce(x.item->>'rotation','') not in ('0','90','180','270'))
 then raise exception 'Invalid preview pages' using errcode='22023';end if;
 r:=p_metadata->'raster';
 if r->>'mime' is distinct from 'image/png'
 or jsonb_typeof(r->'width') is distinct from 'number' or coalesce(r->>'width','') !~ '^[1-9][0-9]{0,3}$'
 or jsonb_typeof(r->'height') is distinct from 'number' or coalesce(r->>'height','') !~ '^[1-9][0-9]{0,3}$'
 then raise exception 'Invalid raster metadata' using errcode='22023';end if;
 width:=(r->>'width')::integer;height:=(r->>'height')::integer;
 if width>1600 or height>1600 then raise exception 'Invalid raster dimensions' using errcode='22023';end if;
 raw:=decode(p_png_base64,'base64');
 if octet_length(raw) not between 33 and 8388608
 or r->'bytes' is distinct from to_jsonb(octet_length(raw))
 or r->>'sha256' is distinct from encode(sha256(raw),'hex')
 or substring(raw from 1 for 16)<>decode('89504e470d0a1a0a0000000d49484452','hex')
 or substring(raw from 17 for 4)<>decode(lpad(to_hex(width),8,'0'),'hex')
 or substring(raw from 21 for 4)<>decode(lpad(to_hex(height),8,'0'),'hex')
 then raise exception 'Invalid raster bytes' using errcode='22023';end if;
 -- Publication is idempotent, never overwrites. Cross-page geometry must agree.
 if exists(select 1 from palma_private.sign_pdf_previews x where x.version_id=v.id
 and (x.metadata->'pages' is distinct from p_metadata->'pages' or x.metadata->'pageCount' is distinct from p_metadata->'pageCount'))
 then raise exception 'Preview geometry changed' using errcode='22023';end if;
 select * into old from palma_private.sign_pdf_previews where version_id=v.id and page=p_page;
 if found then
  if old.metadata=p_metadata and old.png=raw then return false;end if;
  raise exception 'Preview immutable' using errcode='22023';
 end if;
 insert into palma_private.sign_pdf_previews(version_id,page,metadata,png,png_sha256)
 values(v.id,p_page,p_metadata,raw,r->>'sha256');
 insert into palma_private.outbox(workspace_id,action,object_id) values(v.workspace_id,'sign.preview.ready',v.id);
 return true;
end $publish$;

create function public.palma_sign_preview_read(p_workspace uuid,p_matter uuid,p_version uuid,p_page integer) returns jsonb
language plpgsql stable security definer set search_path='' as $read$
declare r palma_private.sign_pdf_previews%rowtype; m jsonb;
begin
 if palma_private.actor() is null or not palma_private.sign_draft_access(p_workspace,p_matter,p_version)
 then raise exception 'Access denied' using errcode='42501';end if;
 if p_page is null or p_page not between 1 and 20 then raise exception 'Invalid page' using errcode='22023';end if;
 m:=palma_private.pipeline_manifest(p_version);
 if m is null then raise exception 'Source unavailable' using errcode='42501';end if;
 select * into r from palma_private.sign_pdf_previews where version_id=p_version and page=p_page;
 if not found then return jsonb_build_object('status','unavailable','workspace',p_workspace,'matter',p_matter,'version',p_version,'page',p_page,'signable',false);end if;
 if r.metadata->'sourceIntegrity' is distinct from m then raise exception 'Source changed' using errcode='42501';end if;
 return jsonb_build_object('status','ready','workspace',p_workspace,'matter',p_matter,'version',p_version,'page',p_page,
 'metadata',r.metadata,'png',replace(encode(r.png,'base64'),chr(10),''),'signable',false);
end $read$;
revoke all on function public.palma_sign_preview_source(uuid),public.palma_sign_preview_publish(uuid,integer,jsonb,text),public.palma_sign_preview_read(uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.palma_sign_preview_source(uuid),public.palma_sign_preview_publish(uuid,integer,jsonb,text) to service_role;
grant execute on function public.palma_sign_preview_read(uuid,uuid,uuid,integer) to authenticated;
