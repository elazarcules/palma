-- Explicit local solo-practice policy. A self-review is an attestation,
-- never independent review, legal advice, consent, activation or posting.
-- Provision only through trusted operator; ownership alone grants nothing.
create table palma_private.finance_solo_review_policies (
 workspace_id uuid not null,entity_id uuid primary key,actor uuid not null,
 active boolean not null default false,
 foreign key(workspace_id,entity_id) references palma_private.finance_entities(workspace_id,id),
 foreign key(workspace_id,actor) references public.memberships(workspace_id,user_id)
);
alter table palma_private.finance_solo_review_policies enable row level security;
revoke all on table palma_private.finance_solo_review_policies from public,anon,authenticated,service_role;
-- Conservative first policy: one active member, a workspace owner, explicit
-- entity opt-in, current edit access and matter participation. No inferred exception
-- for firms with staff, inactive policy or project/personal workspace.
create function palma_private.finance_solo_review_access(w uuid,e uuid,m uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select palma_private.finance_agreement_access(w,e,m,true)
 and exists(select 1 from palma_private.finance_solo_review_policies p
 join public.workspaces x on x.id=p.workspace_id
 join public.memberships a on a.workspace_id=p.workspace_id and a.user_id=p.actor
 where p.workspace_id=w and p.entity_id=e and p.actor=palma_private.actor() and p.active
 and x.kind='firm' and a.active and a.role='owner')
 and not exists(select 1 from public.memberships a where a.workspace_id=w and a.active and a.user_id<>palma_private.actor())
$$;
revoke all on function palma_private.finance_solo_review_access(uuid,uuid,uuid) from public,anon,authenticated,service_role;
alter table palma_private.finance_agreement_review_events drop constraint finance_agreement_review_events_action_check,
 add constraint finance_agreement_review_events_action_check check(action in ('submit','approve','return','self-review'));
drop index palma_private.finance_review_single_decision;
create unique index finance_review_single_decision on palma_private.finance_agreement_review_events(agreement_id,version) where action in ('approve','return','self-review');
create or replace function public.palma_finance_review_status(p_workspace uuid,p_entity uuid,p_matter uuid,p_agreement uuid,p_version integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v palma_private.finance_agreement_versions%rowtype;latest boolean; submitted uuid;decision text; state text;bound boolean;events jsonb; u uuid:=palma_private.actor();
begin
 if not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,false) then raise exception 'Access denied' using errcode='42501';end if;
 select * into v from palma_private.finance_agreement_versions where workspace_id=p_workspace and entity_id=p_entity and matter_id=p_matter and agreement_id=p_agreement and version=p_version;
 if not found then raise exception 'Version unavailable' using errcode='42501';end if;
 select p_version=max(x.version) into latest from palma_private.finance_agreement_versions x where x.agreement_id=p_agreement;
 select exists(select 1 from palma_private.finance_agreement_parties b where b.agreement_id=p_agreement and b.version=p_version and b.role='client')
 and exists(select 1 from palma_private.finance_agreement_parties b where b.agreement_id=p_agreement and b.version=p_version and b.role='payer') into bound;
 select actor into submitted from palma_private.finance_agreement_review_events x where x.agreement_id=p_agreement and x.version=p_version and x.action='submit';
 select action into decision from palma_private.finance_agreement_review_events x where x.agreement_id=p_agreement and x.version=p_version and x.action in ('approve','return','self-review');
 state:=case when decision='self-review' then 'self-reviewed' when decision='approve' then 'internally-reviewed' when decision='return' then 'changes-requested' when submitted is not null then 'in-review' else 'draft' end;
 select coalesce(jsonb_agg(jsonb_build_object('action',x.action,'at',x.created_at,'reason',x.reason) order by case x.action when 'submit' then 0 else 1 end),'[]'::jsonb) into events
 from palma_private.finance_agreement_review_events x where x.agreement_id=p_agreement and x.version=p_version;
 return jsonb_build_object('version',p_version,'state',state,'latest',latest,'bound',bound,'events',events,'postable',false,
 'canSubmit',latest and bound and state='draft' and palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,true),
 'canSelfReview',latest and bound and v.actor=u and (state='draft' or (state='in-review' and submitted=u)) and palma_private.finance_solo_review_access(p_workspace,p_entity,p_matter),
 'canDecide',latest and state='in-review' and u<>v.actor and u<>submitted and palma_private.finance_review_access(p_workspace,p_entity,p_matter));
end$$;


create or replace function palma_private.finance_review_command_core(p_workspace uuid,p_entity uuid,p_matter uuid,p_agreement uuid,p_version integer,p_operation uuid,p_action text,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=palma_private.actor();s jsonb;prior palma_private.finance_agreement_review_events%rowtype;reason text:=nullif(btrim(p_reason),'');
begin
 if u is null or not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,false) then raise exception 'Access denied' using errcode='42501';end if;
 if p_operation is null or p_version is null or p_version<1 or p_action is null or p_action not in ('submit','approve','return','self-review') then raise exception 'Invalid review command' using errcode='22023';end if;
 -- Same lock order as commercial version save. No approval of an obsolete
 -- version after a new version commits; approvals never transfer to new versions.
 perform pg_advisory_xact_lock(hashtextextended('palma.finance.actor:'||u::text,0));
 perform pg_advisory_xact_lock(hashtextextended('palma.finance.entity:'||p_entity::text,0));
 perform 1 from palma_private.finance_entities x join palma_private.finance_terms_grants g on g.workspace_id=x.workspace_id and g.entity_id=x.id
 join public.memberships m on m.workspace_id=g.workspace_id and m.user_id=g.actor
 join public.matter_participants p on p.workspace_id=m.workspace_id and p.user_id=m.user_id
 where x.workspace_id=p_workspace and x.id=p_entity and x.active and g.actor=u and g.active and m.active and p.matter_id=p_matter
 for share of x,g,m,p;
 if not found or not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,false) then raise exception 'Access denied' using errcode='42501';end if;
 if p_action='self-review' then
  perform 1 from palma_private.finance_solo_review_policies where workspace_id=p_workspace and entity_id=p_entity and actor=u and active for share;
  if not found or not palma_private.finance_solo_review_access(p_workspace,p_entity,p_matter) then raise exception 'Solo review unavailable' using errcode='42501';end if;
 elsif p_action='submit' then
  if not palma_private.finance_agreement_access(p_workspace,p_entity,p_matter,true) then raise exception 'Access denied' using errcode='42501';end if;
 else
  perform 1 from palma_private.finance_review_grants where workspace_id=p_workspace and entity_id=p_entity and actor=u and active for share;
  if not found or not palma_private.finance_review_access(p_workspace,p_entity,p_matter) then raise exception 'Access denied' using errcode='42501';end if;
 end if;
 s:=public.palma_finance_review_status(p_workspace,p_entity,p_matter,p_agreement,p_version);
 select * into prior from palma_private.finance_agreement_review_events where actor=u and operation_id=p_operation;
 if found then
  if (prior.workspace_id,prior.entity_id,prior.matter_id,prior.agreement_id,prior.version,prior.action,prior.reason) is distinct from (p_workspace,p_entity,p_matter,p_agreement,p_version,p_action,reason) then raise exception 'Operation mismatch' using errcode='22023';end if;
  return s||jsonb_build_object('status','saved','replayed',true);
 end if;
 if (p_action='return' and (reason is null or length(reason)>500 or reason ~ '[[:cntrl:]]')) or (p_action<>'return' and p_reason is not null) then raise exception 'Correction reason required for return only' using errcode='22023';end if;
 if not (s->>'latest')::boolean then return s||jsonb_build_object('status','conflict');end if;
 if p_action='self-review' then
  if not (s->>'canSelfReview')::boolean then raise exception 'Solo review unavailable' using errcode='42501';end if;
 elsif p_action='submit' then
  if not (s->>'canSubmit')::boolean then raise exception 'Submission unavailable' using errcode='22023';end if;
 else
  if not (s->>'canDecide')::boolean then raise exception 'Independent review unavailable' using errcode='42501';end if;
 end if;
 insert into palma_private.finance_agreement_review_events(workspace_id,entity_id,matter_id,agreement_id,version,actor,operation_id,action,reason)
 values(p_workspace,p_entity,p_matter,p_agreement,p_version,u,p_operation,p_action,reason);
 return public.palma_finance_review_status(p_workspace,p_entity,p_matter,p_agreement,p_version)||jsonb_build_object('status','saved','replayed',false);
end$$;


create or replace function public.palma_finance_review_queue(p_workspace uuid,p_entity uuid,p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$declare result jsonb;begin
 if not palma_private.finance_terms_access(p_workspace,p_entity,false) then raise exception 'Access denied' using errcode='42501';end if;
 if not exists(select 1 from palma_private.finance_review_grants g where g.workspace_id=p_workspace and g.entity_id=p_entity and g.actor=palma_private.actor() and g.active) then return '[]'::jsonb;end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.agreement),'[]'::jsonb) into result from
 (select a.id as agreement,a.matter_id as matter,m.title as matter_title,v.version,t.title as template_title,s.created_at as submitted_at
 from palma_private.finance_agreements a
 join public.matters m on m.workspace_id=a.workspace_id and m.id=a.matter_id
 cross join lateral(select x.version,x.actor,x.template_id,x.template_version from palma_private.finance_agreement_versions x where x.agreement_id=a.id order by x.version desc limit 1) v
 join palma_private.finance_term_versions t on t.entity_id=a.entity_id and t.object_id=v.template_id and t.version=v.template_version
 join palma_private.finance_agreement_review_events s on s.agreement_id=a.id and s.version=v.version and s.action='submit'
 where a.workspace_id=p_workspace and a.entity_id=p_entity and (p_after is null or a.id>p_after)
 and v.actor<>palma_private.actor() and s.actor<>palma_private.actor()
 and palma_private.finance_review_access(p_workspace,p_entity,a.matter_id)
 and not exists(select 1 from palma_private.finance_agreement_review_events d where d.agreement_id=a.id and d.version=v.version and d.action in ('approve','return','self-review'))
 order by a.id limit 50) q;
 return result;
end$$;

-- Existing RPC grants preserved by CREATE OR REPLACE. Direct private access stays denied.
