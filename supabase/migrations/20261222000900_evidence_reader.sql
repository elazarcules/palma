-- Permission-bound extracted text, not original PDF rendering.
create index evidence_reader_access_idx on palma_private.audit_events(actor,created_at desc) where action='reader.extraction.opened';
create function public.palma_evidence_reader(p_workspace uuid,p_version uuid,p_mode text,p_block integer,p_offset integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();v public.document_versions%rowtype;e palma_private.extractions%rowtype;
 n int;x jsonb;t text;result jsonb;parts jsonb;
begin
 select * into v from public.document_versions where id=p_version and workspace_id=p_workspace and state='ready';
 if u is null or not found or not palma_private.review_allowed(p_workspace,v.document_id) then raise exception 'Access denied' using errcode='42501';end if;
 select * into e from palma_private.extractions where version_id=v.id;
 if not found or palma_private.pipeline_manifest(v.id) is null then raise exception 'Source unavailable' using errcode='22023';end if;
 n:=jsonb_array_length(e.payload->'blocks');
 if p_mode is null or p_mode not in ('scan','read') or p_block is null or p_block not between 1 and 10000 or p_offset is null or p_offset<1 then raise exception 'Invalid position' using errcode='22023';end if;
 if p_mode='scan' then
  if p_offset<>1 or p_block>greatest(n,1) then raise exception 'Invalid index' using errcode='22023';end if;
  select coalesce(jsonb_agg(jsonb_build_object('block',q.i,'page',q.x->'page','paragraph',q.x->'paragraph','characters',case when jsonb_typeof(q.x->'text')='string' then length(q.x->>'text') else null end) order by q.i),'[]'::jsonb)
  into parts from (select i,e.payload->'blocks'->(i-1) x from generate_series(p_block,least(n,p_block+24)) i) q;
  result:=jsonb_build_object('items',parts,'next_block',case when p_block+25<=n then p_block+25 else null end);
 else
  if p_block>n then raise exception 'Block unavailable' using errcode='22023';end if;
  x:=e.payload->'blocks'->(p_block-1);
  if jsonb_typeof(x->'text') is distinct from 'string' then raise exception 'Block unavailable' using errcode='22023';end if;
  t:=x->>'text';if p_offset>greatest(1,length(t)) then raise exception 'Offset unavailable' using errcode='22023';end if;
  result:=jsonb_build_object('block',p_block,'offset',p_offset,'text',substring(t from p_offset for 2000),'characters',length(t),'page',x->'page','paragraph',x->'paragraph',
   'next_offset',case when p_offset+2000<=length(t) then p_offset+2000 else null end,'next_block',case when p_block<n then p_block+1 else null end);
 end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,330));
 if (select count(*) from palma_private.audit_events a where a.actor=u and a.action='reader.extraction.opened' and a.created_at>clock_timestamp()-interval '1 minute')>=120 then raise exception 'Reader rate limit' using errcode='22023';end if;
 insert into palma_private.audit_events(workspace_id,actor,action,object_id) values(p_workspace,u,'reader.extraction.opened',v.id);
 return result||jsonb_build_object('schema','palma.reader.v1','workspace',p_workspace,'version',v.id,'extraction_sha256',e.artifact_sha256,'mode',p_mode,'count',n,'assurance','extracted_text_not_original');
end $$;
revoke all on function public.palma_evidence_reader(uuid,uuid,text,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.palma_evidence_reader(uuid,uuid,text,integer,integer) to authenticated;
