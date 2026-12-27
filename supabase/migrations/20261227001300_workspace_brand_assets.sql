-- Private local branding intake. Raw bytes are never exposed to workspace readers.
-- Only trusted worker may attest raster normalization; owner explicitly publishes.
create table palma_private.brand_assets(
 workspace_id uuid not null references public.workspaces(id),id uuid not null default gen_random_uuid(),
 actor uuid not null references auth.users(id),operation_id uuid not null,label text not null,
 source_digest text not null,raw bytea,normalized bytea,digest text,width integer,height integer,
 state text not null default 'pending' check(state in ('pending','normalized','published','rejected')),
 created_at timestamptz not null default clock_timestamp(),published_at timestamptz,
 primary key(workspace_id,id),unique(workspace_id,actor,operation_id),
 check(raw is null or octet_length(raw) between 1 and 524288),
 check(normalized is null or octet_length(normalized) between 1 and 524288),
 check((state='pending')=(raw is not null)),
 check((state in ('normalized','published'))=(normalized is not null)),
 check(normalized is null or (digest=encode(sha256(normalized),'hex') and width between 1 and 1024 and height between 1 and 1024))
);
alter table palma_private.brand_assets enable row level security;
-- Preserve published bytes and immutable identity even under accidental privileged writes.
create function palma_private.brand_asset_transition() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' then raise exception 'Brand asset history retained' using errcode='55000';end if;
 if (new.workspace_id,new.id,new.actor,new.operation_id,new.label,new.source_digest,new.created_at) is distinct from (old.workspace_id,old.id,old.actor,old.operation_id,old.label,old.source_digest,old.created_at) then raise exception 'Immutable asset identity' using errcode='55000';end if;
 if old.state='pending' and new.state in ('normalized','rejected') then return new;end if;
 if old.state='normalized' and new.state='published' and (new.normalized,new.digest,new.width,new.height) is not distinct from (old.normalized,old.digest,old.width,old.height) then return new;end if;
 if old.state='normalized' and new.state='rejected' and new.normalized is null and new.digest is null and new.width is null and new.height is null then return new;end if;
 raise exception 'Immutable asset state' using errcode='55000';
end$$;
create trigger brand_asset_guard before update or delete on palma_private.brand_assets for each row execute function palma_private.brand_asset_transition();
revoke all on function palma_private.brand_asset_transition() from public,anon,authenticated,service_role;
revoke all on table palma_private.brand_assets from public,anon,authenticated,service_role;
create function public.palma_brand_catalog(p_workspace uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'label',label,'state',state,'digest',digest,'width',width,'height',height) order by created_at,id) from palma_private.brand_assets where workspace_id=p_workspace and (state='published' or palma_private.letterhead_owner(p_workspace))),'[]');
end$$;
create function public.palma_brand_stage(p_workspace uuid,p_operation uuid,p_label text,p_data text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();r bytea;h text;a palma_private.brand_assets%rowtype;
begin
 if not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_operation is null or p_label is null or length(btrim(p_label)) not between 1 and 100 or p_label ~ '[[:cntrl:]]' or p_data is null or length(p_data)>699052 or p_data !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'Invalid asset' using errcode='22023';end if;
 r:=decode(p_data,'base64');if octet_length(r) not between 1 and 524288 then raise exception 'Invalid bytes' using errcode='22023';end if;
 if substring(r from 1 for 8)<>decode('89504e470d0a1a0a','hex') and substring(r from 1 for 3)<>decode('ffd8ff','hex') then raise exception 'PNG or JPEG only' using errcode='22023';end if;
 h:=encode(sha256(r),'hex');
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role='owner' for share;
 if not found or not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select * into a from palma_private.brand_assets where workspace_id=p_workspace and actor=u and operation_id=p_operation;
 if found then
  if a.source_digest<>h or a.label<>btrim(p_label) then raise exception 'Operation mismatch' using errcode='22023';end if;
  return jsonb_build_object('status','saved','id',a.id,'state',a.state,'replayed',true);
 end if;
 if (select count(*) from palma_private.brand_assets where workspace_id=p_workspace)>=40 then raise exception 'Asset quota reached' using errcode='22023';end if;
 insert into palma_private.brand_assets(workspace_id,actor,operation_id,label,source_digest,raw) values(p_workspace,u,p_operation,btrim(p_label),h,r) returning * into a;
 return jsonb_build_object('status','saved','id',a.id,'state',a.state,'replayed',false);
end$$;
-- Specific job only; worker must use a locally trusted operator-selected ID.
create function public.palma_brand_worker_read(p_workspace uuid,p_asset uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('data',replace(encode(raw,'base64'),chr(10),''),'sourceDigest',source_digest)
 from palma_private.brand_assets a where a.workspace_id=p_workspace and a.id=p_asset and state='pending'
 and exists(select 1 from public.memberships m where m.workspace_id=a.workspace_id and m.user_id=a.actor and m.active and m.role='owner')
$$;
create function public.palma_brand_worker_finish(p_workspace uuid,p_asset uuid,p_source_digest text,p_png text,p_width integer,p_height integer) returns boolean language plpgsql security definer set search_path='' as $$
declare a palma_private.brand_assets%rowtype;b bytea;
begin
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 select * into a from palma_private.brand_assets where workspace_id=p_workspace and id=p_asset for update;
 if not found or a.source_digest is distinct from p_source_digest then return false;end if;
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=a.actor and active and role='owner' for share;
 if not found then return false;end if;
 if p_png is not null then
  if length(p_png)>699052 or p_png !~ '^[A-Za-z0-9+/]+={0,2}$' or p_width is null or p_height is null or p_width not between 1 and 1024 or p_height not between 1 and 1024 then raise exception 'Invalid normalized image' using errcode='22023';end if;
  b:=decode(p_png,'base64');
  if octet_length(b) not between 24 and 524288 or substring(b from 1 for 8)<>decode('89504e470d0a1a0a','hex') then raise exception 'Invalid PNG' using errcode='22023';end if;
   if substring(b from 13 for 4)<>decode('49484452','hex') or (get_byte(b,16)::bigint*16777216+get_byte(b,17)*65536+get_byte(b,18)*256+get_byte(b,19))<>p_width or (get_byte(b,20)::bigint*16777216+get_byte(b,21)*65536+get_byte(b,22)*256+get_byte(b,23))<>p_height then raise exception 'PNG dimensions mismatch' using errcode='22023';end if;
 end if;
 if a.state<>'pending' then return (a.state='rejected' and b is null) or (a.state in ('normalized','published') and a.normalized=b and a.width=p_width and a.height=p_height);end if;
 update palma_private.brand_assets set raw=null,normalized=b,digest=case when b is not null then encode(sha256(b),'hex') end,width=case when b is not null then p_width end,height=case when b is not null then p_height end,state=case when b is null then 'rejected' else 'normalized' end where workspace_id=p_workspace and id=p_asset;
 return true;
end$$;
create function public.palma_brand_publish(p_workspace uuid,p_asset uuid,p_digest text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a palma_private.brand_assets%rowtype;
begin
 if not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=palma_private.actor() and active and role='owner' for share;
 if not found then raise exception 'Access denied' using errcode='42501';end if;
 select * into a from palma_private.brand_assets where workspace_id=p_workspace and id=p_asset for update;
 if not found or a.state not in ('normalized','published') or a.digest is distinct from p_digest then raise exception 'Asset unavailable' using errcode='42501';end if;
 if a.state='normalized' then update palma_private.brand_assets set state='published',published_at=clock_timestamp() where workspace_id=p_workspace and id=p_asset;end if;
 return jsonb_build_object('status','saved','id',a.id,'state','published','replayed',a.state='published');
end$$;
create function public.palma_brand_discard(p_workspace uuid,p_asset uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a palma_private.brand_assets%rowtype;
begin
 if not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=palma_private.actor() and active and role='owner' for share;
 if not found then raise exception 'Access denied' using errcode='42501';end if;
 select * into a from palma_private.brand_assets where workspace_id=p_workspace and id=p_asset for update;
 if not found or a.state='published' then raise exception 'Asset unavailable' using errcode='42501';end if;
 if a.state<>'rejected' then update palma_private.brand_assets set state='rejected',raw=null,normalized=null,digest=null,width=null,height=null where workspace_id=p_workspace and id=p_asset;end if;
 return jsonb_build_object('status','saved','id',a.id,'state','rejected','replayed',a.state='rejected');
end$$;
revoke all on function public.palma_brand_discard(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_brand_discard(uuid,uuid) to authenticated;
create function public.palma_brand_read(p_workspace uuid,p_asset uuid,p_digest text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a palma_private.brand_assets%rowtype;
begin
 if not palma_private.is_member(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select * into a from palma_private.brand_assets where workspace_id=p_workspace and id=p_asset and digest=p_digest and (state='published' or (state='normalized' and palma_private.letterhead_owner(p_workspace)));
 if not found then raise exception 'Asset unavailable' using errcode='42501';end if;
 return jsonb_build_object('id',a.id,'digest',a.digest,'width',a.width,'height',a.height,'png',replace(encode(a.normalized,'base64'),chr(10),''));
end$$;
create function palma_private.letterhead_logos_validate(w uuid,p jsonb) returns void language plpgsql stable set search_path='' as $$
declare r jsonb;z text;
begin
 if not (p ? 'logos') then return;end if;
 if not palma_private.finance_exact(p->'logos',array['header','footer']) then raise exception 'Invalid logo regions' using errcode='22023';end if;
 foreach z in array array['header','footer'] loop
  r:=p->'logos'->z;if r='null'::jsonb then continue;end if;
  if not palma_private.finance_exact(r,array['asset','digest','widthMm','align','position']) or jsonb_typeof(r->'asset') is distinct from 'string' or jsonb_typeof(r->'digest') is distinct from 'string' or jsonb_typeof(r->'widthMm') is distinct from 'number' or jsonb_typeof(r->'align') is distinct from 'string' or jsonb_typeof(r->'position') is distinct from 'string' then raise exception 'Invalid logo placement' using errcode='22023';end if;
  if (r->>'widthMm')::numeric not between 10 and 80 or r->>'align' not in ('start','center','end') or r->>'position' not in ('before','after') or r->>'digest' !~ '^[a-f0-9]{64}$' then raise exception 'Invalid logo placement' using errcode='22023';end if;
  if not exists(select 1 from palma_private.brand_assets a where a.workspace_id=w and a.id=(r->>'asset')::uuid and a.digest=r->>'digest' and a.state='published') then raise exception 'Logo unavailable' using errcode='42501';end if;
 end loop;
end$$;
create or replace function public.palma_letterhead_save(p_workspace uuid,p_language text,p_expected integer,p_operation uuid,p_layout jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();n integer;v palma_private.letterhead_versions%rowtype;
begin
 if not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_language is null or p_language not in ('he','en','ar') or p_expected is null or p_expected not between 0 and 999999 or p_operation is null then raise exception 'Invalid save' using errcode='22023';end if;
 perform palma_private.letterhead_validate(p_layout-'logos');
 perform palma_private.letterhead_logos_validate(p_workspace,p_layout);
 perform pg_advisory_xact_lock(hashtextextended('palma.letterhead:'||p_workspace::text,0));
 perform 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role='owner' for share;
 if not found or not palma_private.letterhead_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select * into v from palma_private.letterhead_versions where workspace_id=p_workspace and actor=u and operation_id=p_operation;
 if found then
  if (v.language,v.revision,v.layout) is distinct from (p_language,p_expected+1,p_layout) then raise exception 'Operation mismatch' using errcode='22023';end if;
  return public.palma_letterhead_resolve(p_workspace,p_language,v.revision)||jsonb_build_object('replayed',true);
 end if;
 select coalesce(max(revision),0) into n from palma_private.letterhead_versions where workspace_id=p_workspace and language=p_language;
 if n<>p_expected then return jsonb_build_object('status','conflict','revision',n);end if;
 insert into palma_private.letterhead_versions(workspace_id,language,revision,actor,operation_id,layout) values(p_workspace,p_language,n+1,u,p_operation,p_layout);
 return public.palma_letterhead_resolve(p_workspace,p_language,n+1)||jsonb_build_object('replayed',false);
end$$;

revoke all on function palma_private.letterhead_logos_validate(uuid,jsonb),public.palma_brand_catalog(uuid),public.palma_brand_stage(uuid,uuid,text,text),public.palma_brand_publish(uuid,uuid,text),public.palma_brand_read(uuid,uuid,text),public.palma_brand_worker_read(uuid,uuid),public.palma_brand_worker_finish(uuid,uuid,text,text,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.palma_brand_catalog(uuid),public.palma_brand_stage(uuid,uuid,text,text),public.palma_brand_publish(uuid,uuid,text),public.palma_brand_read(uuid,uuid,text) to authenticated;
grant execute on function public.palma_brand_worker_read(uuid,uuid),public.palma_brand_worker_finish(uuid,uuid,text,text,integer,integer) to service_role;
