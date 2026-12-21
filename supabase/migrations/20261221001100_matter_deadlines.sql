-- Date-only, manually recorded deadline candidates. No calculation or legal advice.
create table palma_private.matter_deadlines (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 matter_id uuid not null,
 title text not null check (length(btrim(title)) between 1 and 240),
 due_date date not null check (due_date between date '1900-01-01' and date '9999-12-31'),
 source_ref text not null check (length(btrim(source_ref)) between 1 and 500),
 created_by uuid not null references auth.users(id),
 request_id uuid not null,
 created_at timestamptz not null default now(),
 verified_by uuid references auth.users(id),
 verified_at timestamptz,
 check ((verified_by is null) = (verified_at is null)),
 unique(workspace_id,created_by,request_id),
 foreign key(workspace_id,matter_id) references public.matters(workspace_id,id)
);
create index matter_deadlines_order on palma_private.matter_deadlines(workspace_id,matter_id,due_date,id);
alter table palma_private.matter_deadlines enable row level security;
revoke all on palma_private.matter_deadlines from public,anon,authenticated;

create function public.palma_record_deadline(p_workspace uuid,p_matter uuid,p_title text,p_due date,p_source text,p_request uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); prior palma_private.matter_deadlines%rowtype; result_id uuid;
 t text:=btrim(p_title); s text:=btrim(p_source);
begin
 if not palma_private.is_participant(p_workspace,p_matter) or u is null
 or not exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role in ('owner','admin','lawyer'))
 then raise exception 'Access denied' using errcode='42501'; end if;
 if p_request is null or t is null or length(t) not between 1 and 240
 or s is null or length(s) not between 1 and 500 or t ~ '[[:cntrl:]]' or s ~ '[[:cntrl:]]'
 or p_due is null or p_due not between date '1900-01-01' and date '9999-12-31'
 then raise exception 'Invalid deadline' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_workspace::text||':'||u::text||':deadline:'||p_request::text,0));
 if not palma_private.is_participant(p_workspace,p_matter) or not exists(
 select 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role in ('owner','admin','lawyer'))
 then raise exception 'Access denied' using errcode='42501'; end if;
 select * into prior from palma_private.matter_deadlines
 where workspace_id=p_workspace and created_by=u and request_id=p_request;
 if found then
  if prior.matter_id is distinct from p_matter or prior.title is distinct from t
  or prior.due_date is distinct from p_due or prior.source_ref is distinct from s
  then raise exception 'Request payload changed' using errcode='22023'; end if;
  return prior.id;
 end if;
 insert into palma_private.matter_deadlines(workspace_id,matter_id,title,due_date,source_ref,created_by,request_id)
 values(p_workspace,p_matter,t,p_due,s,u,p_request) returning id into result_id;
 perform palma_private.record_event(p_workspace,'deadline.recorded',result_id);
 return result_id;
end $$;

create function public.palma_list_deadlines(p_workspace uuid,p_matter uuid,p_after_date date default null,p_after_id uuid default null)
returns table(id uuid,title text,due_date date,source_ref text,verified_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if not palma_private.is_participant(p_workspace,p_matter) then raise exception 'Access denied' using errcode='42501'; end if;
 if (p_after_date is null) <> (p_after_id is null) then raise exception 'Invalid cursor' using errcode='22023'; end if;
 return query select d.id,d.title,d.due_date,d.source_ref,d.verified_at
 from palma_private.matter_deadlines d where d.workspace_id=p_workspace and d.matter_id=p_matter
 and (p_after_date is null or (d.due_date,d.id)>(p_after_date,p_after_id))
 order by d.due_date,d.id limit 51;
end $$;

create function public.palma_verify_deadline(p_workspace uuid,p_matter uuid,p_deadline uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); d palma_private.matter_deadlines%rowtype;
begin
 if u is null or not palma_private.is_participant(p_workspace,p_matter) or not exists(
 select 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role in ('owner','admin','lawyer'))
 then raise exception 'Access denied' using errcode='42501'; end if;
 select * into d from palma_private.matter_deadlines where workspace_id=p_workspace and matter_id=p_matter and id=p_deadline for update;
 if not found or not palma_private.is_participant(p_workspace,p_matter) or not exists(
 select 1 from public.memberships where workspace_id=p_workspace and user_id=u and active and role in ('owner','admin','lawyer'))
 then raise exception 'Access denied' using errcode='42501'; end if;
 if d.verified_at is not null then return false; end if;
 update palma_private.matter_deadlines set verified_by=u,verified_at=now() where id=d.id;
 perform palma_private.record_event(p_workspace,'deadline.manually_verified',d.id);
 return true;
end $$;
revoke all on function public.palma_record_deadline(uuid,uuid,text,date,text,uuid),public.palma_list_deadlines(uuid,uuid,date,uuid),public.palma_verify_deadline(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.palma_record_deadline(uuid,uuid,text,date,text,uuid),public.palma_list_deadlines(uuid,uuid,date,uuid),public.palma_verify_deadline(uuid,uuid,uuid) to authenticated;
