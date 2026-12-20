-- Local development: matter-bound client intake, not a global client directory.
create table public.matter_intakes (
 workspace_id uuid not null,
 matter_id uuid not null,
 client_name text not null check (length(btrim(client_name)) between 1 and 160),
 created_by uuid not null references auth.users(id),
 request_id uuid not null,
 created_at timestamptz not null default now(),
 primary key (workspace_id,matter_id),
 unique (workspace_id,created_by,request_id),
 foreign key (workspace_id,matter_id) references public.matters(workspace_id,id)
);
alter table public.matter_intakes enable row level security;
revoke all on public.matter_intakes from public,anon,authenticated;
grant select(workspace_id,matter_id,client_name) on public.matter_intakes to authenticated;
create policy matter_intake_read on public.matter_intakes for select to authenticated
 using (palma_private.is_participant(workspace_id,matter_id));

create function public.palma_create_client_matter(p_workspace uuid,p_title text,p_client_name text,p_request uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); prior public.matter_intakes%rowtype; m uuid;
 t text:=btrim(p_title); n text:=btrim(p_client_name);
begin
 if u is null or not exists(select 1 from public.memberships
  where workspace_id=p_workspace and user_id=u and active and role in ('owner','admin','lawyer'))
 then raise exception 'Access denied' using errcode='42501'; end if;
 if p_request is null or t is null or length(t) not between 1 and 240
 or n is null or length(n) not between 1 and 160 or t ~ '[[:cntrl:]]' or n ~ '[[:cntrl:]]'
 then raise exception 'Invalid intake' using errcode='22023'; end if;
 -- Serialize retries of the same caller/workspace/request. No global client matching.
 perform pg_advisory_xact_lock(hashtextextended(p_workspace::text||':'||u::text||':'||p_request::text,0));
 select * into prior from public.matter_intakes
 where workspace_id=p_workspace and created_by=u and request_id=p_request;
 if found then
  if not palma_private.is_participant(p_workspace,prior.matter_id)
  then raise exception 'Access denied' using errcode='42501'; end if;
  if prior.client_name is distinct from n or not exists(select 1 from public.matters
   where workspace_id=p_workspace and id=prior.matter_id and title=t)
  then raise exception 'Request payload changed' using errcode='22023'; end if;
  return prior.matter_id;
 end if;
 -- Both operations and their audit events commit or roll back together.
 m:=public.palma_create_matter(p_workspace,t);
 insert into public.matter_intakes(workspace_id,matter_id,client_name,created_by,request_id)
 values(p_workspace,m,n,u,p_request);
 perform palma_private.record_event(p_workspace,'matter.intake.created',m);
 return m;
end $$;
revoke all on function public.palma_create_client_matter(uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.palma_create_client_matter(uuid,text,text,uuid) to authenticated;
