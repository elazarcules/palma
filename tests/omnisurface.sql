\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,role,aud) values
 ('40000000-0000-0000-0000-000000000001','search-owner@example.invalid',now(),'authenticated','authenticated'),
 ('40000000-0000-0000-0000-000000000002','search-other@example.invalid',now(),'authenticated','authenticated');
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('90000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001',now(),now()),
 ('90000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000002',now(),now());
create temp table osf(k text primary key,v uuid not null);
grant select,insert on osf to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','40000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"40000000-0000-0000-0000-000000000001","session_id":"90000000-0000-0000-0000-000000000001"}',true);
insert into osf values('w',public.palma_bootstrap_personal());
insert into osf values('m',public.palma_create_matter((select v from osf where k='w'),'חוזה סינתטי'));
insert into osf values('r',public.palma_create_resource((select v from osf where k='w'),(select v from osf where k='m'),'document','חוזה 100%'));
do $$ begin
 if (select count(*) from public.palma_search_workspace((select v from osf where k='w'),'חוזה'))<>2 then raise exception 'owner search'; end if;
 if (select count(*) from public.palma_search_workspace((select v from osf where k='w'),'0%'))<>1 then raise exception 'literal percent'; end if;
 if exists(select 1 from public.palma_search_workspace((select v from osf where k='w'),'ח')) then raise exception 'short query'; end if;
end $$;
reset role;
insert into public.memberships(workspace_id,user_id,role) values((select v from osf where k='w'),'40000000-0000-0000-0000-000000000002','admin');
set local role authenticated;
select set_config('request.jwt.claim.sub','40000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"40000000-0000-0000-0000-000000000002","session_id":"90000000-0000-0000-0000-000000000002"}',true);
do $$ begin
 if exists(select 1 from public.palma_search_workspace((select v from osf where k='w'),'חוזה')) then raise exception 'admin search leak'; end if;
end $$;
reset role;
insert into palma_private.resource_denials values((select v from osf where k='w'),(select v from osf where k='r'),'40000000-0000-0000-0000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','40000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"40000000-0000-0000-0000-000000000001","session_id":"90000000-0000-0000-0000-000000000001"}',true);
do $$ begin
 if (select count(*) from public.palma_search_workspace((select v from osf where k='w'),'חוזה'))<>1 then raise exception 'revoked resource search leak'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
 begin
  perform public.palma_search_workspace(null,'חוזה');
  raise exception 'anonymous search allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
reset role;
select palma_private.block_identity_session('40000000-0000-0000-0000-000000000001','90000000-0000-0000-0000-000000000001','search-integration');
set local role authenticated;
do $$ begin
 if exists(select 1 from public.palma_search_workspace((select v from osf where k='w'),'חוזה')) then raise exception 'blocked session search leak'; end if;
end $$;
reset role;
rollback;
\echo 'Palma OmniSurface search assertions passed'
