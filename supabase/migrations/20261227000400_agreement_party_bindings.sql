-- Canonical matter party bindings, immutable per commercial draft revision.
-- Not a signature, liability allocation, invoice-recipient determination, or activation.
alter table palma_private.finance_agreements drop constraint finance_agreements_workspace_id_matter_id_fkey,
 add foreign key(workspace_id,matter_id) references public.matters(workspace_id,id);
alter table palma_private.finance_agreement_operations drop constraint finance_agreement_operations_workspace_id_matter_id_fkey,
 add foreign key(workspace_id,matter_id) references public.matters(workspace_id,id);
alter table palma_private.finance_agreement_versions add constraint agreement_version_scoped_unique unique(workspace_id,entity_id,matter_id,agreement_id,version);
create table palma_private.finance_agreement_parties (
 workspace_id uuid not null,entity_id uuid not null,matter_id uuid not null,agreement_id uuid not null,version integer not null,
 party_id uuid not null,role text not null check(role in ('client','payer','service-recipient')),
 primary key(agreement_id,version,party_id,role),
 foreign key(workspace_id,entity_id,matter_id,agreement_id,version) references palma_private.finance_agreement_versions(workspace_id,entity_id,matter_id,agreement_id,version),
 foreign key(workspace_id,matter_id,party_id,role) references palma_private.matter_parties(workspace_id,matter_id,party_id,role)
);
alter table palma_private.finance_agreement_parties enable row level security;
revoke all on table palma_private.finance_agreement_parties from public,anon,authenticated,service_role;
create trigger immutable before update or delete on palma_private.finance_agreement_parties
 for each row execute function palma_private.finance_immutable();
create or replace function palma_private.finance_agreement_access(w uuid,e uuid,m uuid,editing boolean) returns boolean
language sql stable security definer set search_path='' as $$
 select palma_private.finance_terms_access(w,e,editing) and palma_private.is_participant(w,m)
 and exists(select 1 from palma_private.matter_parties l where l.workspace_id=w and l.matter_id=m and l.role='client')
$$;
create function palma_private.agreement_party_validate(w uuid,m uuid,bindings jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare b jsonb;p uuid;r text;seen text[]:='{}';normalized jsonb:='[]';client boolean:=false;payer boolean:=false;
begin
 if jsonb_typeof(bindings) is distinct from 'array' then raise exception 'Invalid party selection' using errcode='22023';end if;
 if jsonb_array_length(bindings) not between 2 and 32 then raise exception 'Invalid party count' using errcode='22023';end if;
 for b in select value from jsonb_array_elements(bindings) loop
  if not palma_private.finance_exact(b,array['party','role']) or jsonb_typeof(b->'party') is distinct from 'string'
  or jsonb_typeof(b->'role') is distinct from 'string' then raise exception 'Invalid party binding' using errcode='22023';end if;
  p:=(b->>'party')::uuid;r:=b->>'role';
  if r not in ('client','payer','service-recipient') or (p::text||':'||r)=any(seen) then raise exception 'Invalid or duplicate role' using errcode='22023';end if;
  if not exists(select 1 from palma_private.matter_parties l where l.workspace_id=w and l.matter_id=m and l.party_id=p and l.role=r) then raise exception 'Party role unavailable' using errcode='42501';end if;
  seen:=array_append(seen,p::text||':'||r);client:=client or r='client';payer:=payer or r='payer';
  normalized:=normalized||jsonb_build_array(jsonb_build_object('party',p,'role',r));
 end loop;
 if not client or not payer then raise exception 'Client and payer must be explicit' using errcode='22023';end if;
 return (select jsonb_agg(value order by value->>'party',value->>'role') from jsonb_array_elements(normalized));
exception when invalid_text_representation then raise exception 'Invalid party ID' using errcode='22023';
end$$;
create function palma_private.finance_agreement_save_core(p_workspace uuid,p_entity uuid,p_matter uuid,p_agreement uuid,p_operation uuid,p_expected integer,p_template uuid,p_template_version integer,p_rate uuid,p_rate_version integer,p_from date,p_until date,p_parties jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor(); a uuid; v integer; req jsonb; result jsonb;
 prior palma_private.finance_agreement_operations%rowtype;
 t palma_private.finance_term_versions%rowtype; r palma_private.finance_term_versions%rowtype; bindings jsonb;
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
 join public.matters i on i.workspace_id=p.workspace_id and i.id=p.matter_id
 where x.workspace_id=p_workspace and x.id=p_entity and x.active and g.actor=u and g.active and g.permission='edit' and m.active and p.matter_id=p_matter
 for share of x,g,m,p,i;
 if not found or not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,true) then raise exception 'Access denied' using errcode='42501';end if;
 if p_parties is null then
  if not exists(select 1 from public.matter_intakes where workspace_id=p_workspace and matter_id=p_matter) then raise exception 'Legacy intake unavailable' using errcode='42501';end if;
 else
  bindings:=palma_private.agreement_party_validate(p_workspace,p_matter,p_parties);
 end if;
 req:=jsonb_build_object('workspace',p_workspace,'entity',p_entity,'matter',p_matter,'agreement',p_agreement,'expected',p_expected,'template',p_template,'templateVersion',p_template_version,'rate',p_rate,'rateVersion',p_rate_version,'from',p_from,'until',p_until);
 if bindings is not null then req:=req||jsonb_build_object('parties',bindings);end if;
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
 if bindings is null and exists(select 1 from palma_private.finance_agreement_parties where agreement_id=a) then raise exception 'Explicit party selection required' using errcode='22023';end if;
 insert into palma_private.finance_agreement_versions(workspace_id,entity_id,matter_id,agreement_id,version,template_id,template_version,rate_id,rate_version,effective_from,effective_until,actor)
 values(p_workspace,p_entity,p_matter,a,v+1,p_template,p_template_version,p_rate,p_rate_version,p_from,p_until,u);
 result:=jsonb_build_object('status','saved','agreement',a,'version',v+1,'state','draft','postable',false,'replayed',false);
 if bindings is not null then
  insert into palma_private.finance_agreement_parties(workspace_id,entity_id,matter_id,agreement_id,version,party_id,role)
  select p_workspace,p_entity,p_matter,a,v+1,(b->>'party')::uuid,b->>'role' from jsonb_array_elements(bindings) b;
  result:=result||jsonb_build_object('partyBinding','explicit-draft');
 end if;
 insert into palma_private.finance_agreement_operations(actor,operation_id,workspace_id,entity_id,matter_id,request,response) values(u,p_operation,p_workspace,p_entity,p_matter,req,result);
 return result;
end$$;

-- Legacy API remains draft-only for compatibility. It cannot create an unbound
-- revision after explicit parties were selected. Existing unbound drafts are not inferred.
create or replace function public.palma_finance_agreement_save(p_workspace uuid,p_entity uuid,p_matter uuid,p_agreement uuid,p_operation uuid,p_expected integer,p_template uuid,p_template_version integer,p_rate uuid,p_rate_version integer,p_from date,p_until date) returns jsonb
language sql security definer set search_path='' as $$
 select palma_private.finance_agreement_save_core(p_workspace,p_entity,p_matter,p_agreement,p_operation,p_expected,p_template,p_template_version,p_rate,p_rate_version,p_from,p_until,null)
$$;
create function public.palma_finance_agreement_save_bound(p_workspace uuid,p_entity uuid,p_matter uuid,p_agreement uuid,p_operation uuid,p_expected integer,p_template uuid,p_template_version integer,p_rate uuid,p_rate_version integer,p_from date,p_until date,p_parties jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$begin
 if p_parties is null then raise exception 'Party selection required' using errcode='22023';end if;
 return palma_private.finance_agreement_save_core(p_workspace,p_entity,p_matter,p_agreement,p_operation,p_expected,p_template,p_template_version,p_rate,p_rate_version,p_from,p_until,p_parties);
end$$;
create function public.palma_finance_agreement_parties(p_workspace uuid,p_entity uuid,p_matter uuid,p_agreement uuid,p_version integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$declare result jsonb;begin
 if not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,false)
 or not exists(select 1 from palma_private.finance_agreement_versions v where v.workspace_id=p_workspace and v.entity_id=p_entity and v.matter_id=p_matter and v.agreement_id=p_agreement and v.version=p_version)
 then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(jsonb_build_object('party',b.party_id,'role',b.role,'name',p.display_name) order by b.party_id,b.role),'[]'::jsonb) into result
 from palma_private.finance_agreement_parties b join palma_private.parties p on p.workspace_id=b.workspace_id and p.id=b.party_id
 where b.workspace_id=p_workspace and b.entity_id=p_entity and b.matter_id=p_matter and b.agreement_id=p_agreement and b.version=p_version;
 return jsonb_build_object('binding',case when jsonb_array_length(result)=0 then 'unbound-legacy-draft' else 'explicit-draft' end,'parties',result,'postable',false);
end$$;
revoke all on function palma_private.agreement_party_validate(uuid,uuid,jsonb),palma_private.finance_agreement_save_core(uuid,uuid,uuid,uuid,uuid,integer,uuid,integer,uuid,integer,date,date,jsonb) from public,anon,authenticated,service_role;
revoke all on function public.palma_finance_agreement_save_bound(uuid,uuid,uuid,uuid,uuid,integer,uuid,integer,uuid,integer,date,date,jsonb),public.palma_finance_agreement_parties(uuid,uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.palma_finance_agreement_save_bound(uuid,uuid,uuid,uuid,uuid,integer,uuid,integer,uuid,integer,date,date,jsonb),public.palma_finance_agreement_parties(uuid,uuid,uuid,uuid,integer) to authenticated;
