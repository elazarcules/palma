-- Professional audit v1: client-reported capture metadata and server-generated matter summary receipts.
-- Do not infer actual screenshots from client claims. No image content is stored.
create table palma_private.professional_events (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 matter_id uuid not null,
 actor uuid not null references auth.users(id),
 session_id uuid not null,
 request_id uuid not null,
 kind text not null check(kind in ('capture.reported','matter.summary.generated')),
 source text not null check(source in ('android_callback_report','ios_callback_report','server')),
 received_at timestamptz not null default clock_timestamp(),
 content_sha256 text check(content_sha256 is null or content_sha256 ~ '^[0-9a-f]{64}$'),
 unique(actor,request_id),
 foreign key(workspace_id,matter_id) references public.matters(workspace_id,id),
 check((kind='matter.summary.generated')=(source='server')),
 check((kind='matter.summary.generated')=(content_sha256 is not null))
);
create index professional_events_case_idx on palma_private.professional_events(workspace_id,matter_id,received_at desc,id);
create index professional_events_actor_idx on palma_private.professional_events(actor,received_at);
alter table palma_private.professional_events enable row level security;
revoke all on palma_private.professional_events from public,anon,authenticated,service_role;

-- Explicit reviewers only, and only if still participants. Workspace admins do not inherit this role.
create table palma_private.professional_auditors (
 workspace_id uuid not null,matter_id uuid not null,user_id uuid not null,
 primary key(workspace_id,matter_id,user_id),
 foreign key(workspace_id,matter_id,user_id) references public.matter_participants(workspace_id,matter_id,user_id)
);
alter table palma_private.professional_auditors enable row level security;
revoke all on palma_private.professional_auditors from public,anon,authenticated,service_role;

create function public.palma_report_screen_capture(p_workspace uuid,p_matter uuid,p_request uuid,p_source text)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); s uuid; e palma_private.professional_events%rowtype; result uuid;
begin
 if u is null or not palma_private.is_participant(p_workspace,p_matter) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_request is null or p_source is null or p_source not in ('android_callback_report','ios_callback_report')
 then raise exception 'Invalid report' using errcode='22023'; end if;
 s:=(auth.jwt()->>'session_id')::uuid;
 perform pg_advisory_xact_lock(hashtextextended(u::text,319));
 select * into e from palma_private.professional_events where actor=u and request_id=p_request;
 if found then
  if e.workspace_id is distinct from p_workspace or e.matter_id is distinct from p_matter or e.session_id is distinct from s or e.kind<>'capture.reported' or e.source is distinct from p_source
  then raise exception 'Request conflict' using errcode='22023'; end if;
  return e.id;
 end if;
 if (select count(*) from palma_private.professional_events where actor=u and kind='capture.reported' and received_at>clock_timestamp()-interval '1 minute')>=60
 then raise exception 'Report rate limit' using errcode='22023'; end if;
 insert into palma_private.professional_events(workspace_id,matter_id,actor,session_id,request_id,kind,source)
 values(p_workspace,p_matter,u,s,p_request,'capture.reported',p_source) returning id into result;
 return result;
end $$;

-- Return only accessible matter metadata and visible resource rows. No bytes, text extraction, or other cases.
-- A server receipt attests generation, not saving or delivery. Retry produces a new receipt; no false idempotent snapshot claim.
create function public.palma_export_matter_summary(p_workspace uuid,p_matter uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); s uuid; result uuid; at_time timestamptz; summary jsonb; items jsonb; payload jsonb; export_text text; digest_hex text;
begin
 if u is null or not palma_private.is_participant(p_workspace,p_matter) then raise exception 'Access denied' using errcode='42501'; end if;
 -- Export authority explicitly requires a participant with share authority.
 if not exists(select 1 from public.matter_participants p where p.workspace_id=p_workspace and p.matter_id=p_matter and p.user_id=u and p.can_share)
 then raise exception 'Export denied' using errcode='42501'; end if;
 s:=(auth.jwt()->>'session_id')::uuid;
 select jsonb_build_object('id',m.id,'title',m.title) into summary from public.matters m where m.workspace_id=p_workspace and m.id=p_matter;
 if summary is null then raise exception 'Access denied' using errcode='42501'; end if;
 select coalesce(jsonb_agg(q.item order by q.id),'[]'::jsonb) into items
 from (select r.id,jsonb_build_object('id',r.id,'kind',r.kind,'title',r.title,'status',r.status) as item
 from public.resources r where r.workspace_id=p_workspace and r.matter_id=p_matter
 and palma_private.can_resource(p_workspace,r.id,'read') order by r.id limit 501) q;
 if jsonb_array_length(items)>500 then raise exception 'Summary limit exceeded' using errcode='22023'; end if;
 result:=gen_random_uuid();at_time:=clock_timestamp();
 payload:=jsonb_build_object('schema','palma.matter-summary.v1','receipt',result,'generated_at',at_time,'matter',summary,'resources',items);
 export_text:=payload::text;
 digest_hex:=encode(extensions.digest(convert_to(export_text,'UTF8'),'sha256'),'hex');
 insert into palma_private.professional_events(id,workspace_id,matter_id,actor,session_id,request_id,kind,source,received_at,content_sha256)
 values(result,p_workspace,p_matter,u,s,gen_random_uuid(),'matter.summary.generated','server',at_time,digest_hex);
 return payload||jsonb_build_object('export_text',export_text,'sha256',digest_hex);
end $$;

-- Own activity by default. Reviewer assignment is privileged/manual until governance UI exists.
create function public.palma_list_professional_events(p_workspace uuid,p_matter uuid,p_before timestamptz default null,p_before_id uuid default null)
returns table(id uuid,actor uuid,kind text,source text,received_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); reviewer boolean;
begin
 if u is null or not palma_private.is_participant(p_workspace,p_matter) then raise exception 'Access denied' using errcode='42501'; end if;
 if (p_before is null)<>(p_before_id is null) then raise exception 'Invalid cursor' using errcode='22023'; end if;
 select exists(select 1 from palma_private.professional_auditors a where a.workspace_id=p_workspace and a.matter_id=p_matter and a.user_id=u) into reviewer;
 return query select e.id,e.actor,e.kind,e.source,e.received_at from palma_private.professional_events e
 where e.workspace_id=p_workspace and e.matter_id=p_matter and (reviewer or e.actor=u)
 and (p_before is null or (e.received_at,e.id)<(p_before,p_before_id))
 order by e.received_at desc,e.id desc limit 50;
end $$;
revoke all on function public.palma_report_screen_capture(uuid,uuid,uuid,text),public.palma_export_matter_summary(uuid,uuid),public.palma_list_professional_events(uuid,uuid,timestamptz,uuid)
from public,anon,authenticated,service_role;
grant execute on function public.palma_report_screen_capture(uuid,uuid,uuid,text),public.palma_export_matter_summary(uuid,uuid),public.palma_list_professional_events(uuid,uuid,timestamptz,uuid) to authenticated;

-- Read-only case activity projection. Existing server audit is not copied or rewritten.
-- Do not expose arbitrary legacy event object IDs or denied resource metadata.
create function public.palma_list_case_activity(p_workspace uuid,p_matter uuid)
returns table(id text,actor uuid,kind text,source text,received_at timestamptz,content_sha256 text)
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); reviewer boolean;
begin
 if u is null or not palma_private.is_participant(p_workspace,p_matter) then raise exception 'Access denied' using errcode='42501'; end if;
 select exists(select 1 from palma_private.professional_auditors a where a.workspace_id=p_workspace and a.matter_id=p_matter and a.user_id=u) into reviewer;
 return query
 select q.id,q.actor,q.kind,q.source,q.received_at,q.content_sha256 from (
  select 'capture:'||e.id::text id,e.actor,e.kind,e.source,e.received_at,e.content_sha256
  from palma_private.professional_events e where e.workspace_id=p_workspace and e.matter_id=p_matter and (reviewer or e.actor=u)
  union all
  select 'core:'||a.id::text,a.actor,a.action,'server',a.created_at,null::text
  from palma_private.audit_events a join public.resources r on r.workspace_id=a.workspace_id and r.id=a.object_id
  where a.workspace_id=p_workspace and r.matter_id=p_matter and (reviewer or a.actor=u)
  and a.action in ('resource.created','task.completed','task.completion_undone','task.completion_redone')
  and palma_private.can_resource(p_workspace,r.id,'read')
 ) q order by q.received_at desc,q.id desc limit 50;
end $$;
revoke all on function public.palma_list_case_activity(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_list_case_activity(uuid,uuid) to authenticated;
