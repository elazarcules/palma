-- Local connected reference. Matter-bound commercial proposals only.
-- Existing intake is NOT a canonical global client identity.
alter table palma_private.finance_term_versions add constraint finance_term_entity_version_unique unique(entity_id,object_id,version);
create table palma_private.finance_agreements (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 entity_id uuid not null,
 matter_id uuid not null,
 unique(workspace_id,entity_id,matter_id,id),
 foreign key(workspace_id,entity_id) references palma_private.finance_entities(workspace_id,id),
 foreign key(workspace_id,matter_id) references public.matter_intakes(workspace_id,matter_id)
);
create table palma_private.finance_agreement_versions (
 workspace_id uuid not null,entity_id uuid not null,matter_id uuid not null,agreement_id uuid not null,
 version integer not null check(version between 1 and 1000000),
 template_id uuid not null,template_version integer not null,
 rate_id uuid,rate_version integer,
 effective_from date not null,effective_until date,
 state text not null default 'draft' check(state='draft'),
 actor uuid not null references auth.users(id),created_at timestamptz not null default clock_timestamp(),
 primary key(agreement_id,version),
 foreign key(workspace_id,entity_id,matter_id,agreement_id) references palma_private.finance_agreements(workspace_id,entity_id,matter_id,id),
 foreign key(entity_id,template_id,template_version) references palma_private.finance_term_versions(entity_id,object_id,version),
 foreign key(entity_id,rate_id,rate_version) references palma_private.finance_term_versions(entity_id,object_id,version),
 check((rate_id is null)=(rate_version is null)),
 check(effective_until is null or effective_until>effective_from)
);
create table palma_private.finance_agreement_operations (
 actor uuid not null references auth.users(id),operation_id uuid not null,
 workspace_id uuid not null,entity_id uuid not null,matter_id uuid not null,
 request jsonb not null,response jsonb not null,created_at timestamptz not null default clock_timestamp(),
 primary key(actor,operation_id),
 foreign key(workspace_id,entity_id) references palma_private.finance_entities(workspace_id,id),
 foreign key(workspace_id,matter_id) references public.matter_intakes(workspace_id,matter_id)
);
do $$declare t text;begin
 foreach t in array array['finance_agreements','finance_agreement_versions','finance_agreement_operations'] loop
 execute format('alter table palma_private.%I enable row level security',t);
 execute format('revoke all on table palma_private.%I from public,anon,authenticated,service_role',t);
 execute format('create trigger immutable before update or delete on palma_private.%I for each row execute function palma_private.finance_immutable()',t);
 end loop;
end$$;
create index finance_agreement_scope on palma_private.finance_agreements(workspace_id,entity_id,matter_id,id);
create function palma_private.finance_agreement_access(w uuid,e uuid,m uuid,editing boolean) returns boolean
language sql stable security definer set search_path='' as $$
 select palma_private.finance_terms_access(w,e,editing) and palma_private.is_participant(w,m)
 and exists(select 1 from public.matter_intakes i where i.workspace_id=w and i.matter_id=m)
$$;
create function public.palma_finance_agreement_save(p_workspace uuid,p_entity uuid,p_matter uuid,p_agreement uuid,p_operation uuid,p_expected integer,p_template uuid,p_template_version integer,p_rate uuid,p_rate_version integer,p_from date,p_until date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); a uuid; v integer; req jsonb; result jsonb;
 prior palma_private.finance_agreement_operations%rowtype;
 t palma_private.finance_term_versions%rowtype; r palma_private.finance_term_versions%rowtype;
begin
 if u is null or not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,true) then raise exception 'Access denied' using errcode='42501';end if;
 if p_operation is null or p_expected is null or p_expected not between 0 and 999999
 or ((p_agreement is null) is distinct from (p_expected=0))
 or p_template is null or p_template_version is null or p_template_version<1
 or ((p_rate is null) is distinct from (p_rate_version is null)) or (p_rate_version is not null and p_rate_version<1)
 or p_from is null or not isfinite(p_from) or (p_until is not null and (not isfinite(p_until) or p_until<=p_from))
 then raise exception 'Invalid draft' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('palma.finance.actor:'||u::text,0));
 perform pg_advisory_xact_lock(hashtextextended('palma.finance.entity:'||p_entity::text,0));
 perform 1 from palma_private.finance_entities x join palma_private.finance_terms_grants g on g.workspace_id=x.workspace_id and g.entity_id=x.id
 join public.memberships m on m.workspace_id=g.workspace_id and m.user_id=g.actor
 join public.matter_participants p on p.workspace_id=m.workspace_id and p.user_id=m.user_id
 join public.matter_intakes i on i.workspace_id=p.workspace_id and i.matter_id=p.matter_id
 where x.workspace_id=p_workspace and x.id=p_entity and x.active and g.actor=u and g.active and g.permission='edit' and m.active and p.matter_id=p_matter
 for share of x,g,m,p,i;
 if not found or not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,true) then raise exception 'Access denied' using errcode='42501';end if;
 req:=jsonb_build_object('workspace',p_workspace,'entity',p_entity,'matter',p_matter,'agreement',p_agreement,'expected',p_expected,'template',p_template,'templateVersion',p_template_version,'rate',p_rate,'rateVersion',p_rate_version,'from',p_from,'until',p_until);
 select * into prior from palma_private.finance_agreement_operations where actor=u and operation_id=p_operation;
 if found then
 if prior.request is distinct from req then raise exception 'Operation mismatch' using errcode='22023';end if;
 return prior.response||jsonb_build_object('replayed',true);
 end if;
 select x.* into t from palma_private.finance_term_versions x join palma_private.finance_term_objects o on o.id=x.object_id and o.entity_id=x.entity_id
 where x.entity_id=p_entity and x.object_id=p_template and x.version=p_template_version and o.kind='fee-template';
 if not found then raise exception 'Template unavailable' using errcode='42501';end if;
 if p_from<t.effective_from or (t.effective_until is not null and (p_until is null or p_until>t.effective_until)) then raise exception 'Outside proposed template interval' using errcode='22023';end if;
 if p_rate is null and exists(select 1 from jsonb_array_elements(t.terms->'items') q where q->>'kind'='hourly') then raise exception 'Hourly component requires rate reference' using errcode='22023';end if;
 if p_rate is not null then
 select x.* into r from palma_private.finance_term_versions x join palma_private.finance_term_objects o on o.id=x.object_id and o.entity_id=x.entity_id
 where x.entity_id=p_entity and x.object_id=p_rate and x.version=p_rate_version and o.kind='rate-card';
 if not found then raise exception 'Rate unavailable' using errcode='42501';end if;
 if p_from<r.effective_from or (r.effective_until is not null and (p_until is null or p_until>r.effective_until)) then raise exception 'Outside proposed rate interval' using errcode='22023';end if;
 end if;
 if p_agreement is null then
 insert into palma_private.finance_agreements(workspace_id,entity_id,matter_id) values(p_workspace,p_entity,p_matter) returning id into a;v:=0;
 else
 select id into a from palma_private.finance_agreements where workspace_id=p_workspace and entity_id=p_entity and matter_id=p_matter and id=p_agreement;
 if not found then raise exception 'Agreement unavailable' using errcode='42501';end if;
 select max(version) into v from palma_private.finance_agreement_versions where agreement_id=a;
 end if;
 if v is distinct from p_expected then return jsonb_build_object('status','conflict');end if;
 insert into palma_private.finance_agreement_versions(workspace_id,entity_id,matter_id,agreement_id,version,template_id,template_version,rate_id,rate_version,effective_from,effective_until,actor)
 values(p_workspace,p_entity,p_matter,a,v+1,p_template,p_template_version,p_rate,p_rate_version,p_from,p_until,u);
 result:=jsonb_build_object('status','saved','agreement',a,'version',v+1,'state','draft','postable',false,'replayed',false);
 insert into palma_private.finance_agreement_operations(actor,operation_id,workspace_id,entity_id,matter_id,request,response) values(u,p_operation,p_workspace,p_entity,p_matter,req,result);
 return result;
end$$;
-- Only exact matter and entity, including current denial checks; no broad client search.
create function public.palma_finance_agreement_history(p_workspace uuid,p_entity uuid,p_matter uuid,p_agreement uuid,p_before integer default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$declare result jsonb;begin
 if not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,false) or not exists(select 1 from palma_private.finance_agreements where workspace_id=p_workspace and entity_id=p_entity and matter_id=p_matter and id=p_agreement) then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.version desc),'[]'::jsonb) into result from
 (select version,template_id,template_version,rate_id,rate_version,effective_from,effective_until,state,created_at
 from palma_private.finance_agreement_versions where workspace_id=p_workspace and entity_id=p_entity and matter_id=p_matter and agreement_id=p_agreement and (p_before is null or version<p_before) order by version desc limit 50) q;
 return result;
end$$;
create function public.palma_finance_agreement_list(p_workspace uuid,p_entity uuid,p_matter uuid,p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$declare result jsonb;begin
 if not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,false) then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb) into result from
 (select a.id,v.version,v.template_id,v.template_version,v.rate_id,v.rate_version,v.effective_from,v.effective_until,v.state
 from palma_private.finance_agreements a cross join lateral(select x.version,x.template_id,x.template_version,x.rate_id,x.rate_version,x.effective_from,x.effective_until,x.state from palma_private.finance_agreement_versions x where x.agreement_id=a.id order by x.version desc limit 1) v
 where a.workspace_id=p_workspace and a.entity_id=p_entity and a.matter_id=p_matter and (p_after is null or a.id>p_after) order by a.id limit 50) q;
 return result;
end$$;
-- Recover recent saved-operation receipts after reload without storing browser IDs
-- or returning the original request payload. A missing receipt is not proof of failure.
create function public.palma_finance_agreement_receipts(p_workspace uuid,p_entity uuid,p_matter uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$declare result jsonb;begin
 if not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,false) then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc,q.operation_id),'[]'::jsonb) into result from
 (select operation_id,response,created_at from palma_private.finance_agreement_operations where actor=palma_private.actor() and workspace_id=p_workspace and entity_id=p_entity and matter_id=p_matter order by created_at desc,operation_id limit 50) q;
 return result;
end$$;
revoke all on function palma_private.finance_agreement_access(uuid,uuid,uuid,boolean) from public,anon,authenticated,service_role;
revoke all on function public.palma_finance_agreement_save(uuid,uuid,uuid,uuid,uuid,integer,uuid,integer,uuid,integer,date,date),public.palma_finance_agreement_history(uuid,uuid,uuid,uuid,integer),public.palma_finance_agreement_list(uuid,uuid,uuid,uuid),public.palma_finance_agreement_receipts(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.palma_finance_agreement_save(uuid,uuid,uuid,uuid,uuid,integer,uuid,integer,uuid,integer,date,date),public.palma_finance_agreement_history(uuid,uuid,uuid,uuid,integer),public.palma_finance_agreement_list(uuid,uuid,uuid,uuid),public.palma_finance_agreement_receipts(uuid,uuid,uuid) to authenticated;
