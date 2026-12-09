-- Parowanie VitaUp. Nowe tabele przechowują wyłącznie powiązania i skróty tokenów.
-- Nie zmienia kont, członkostw, dzienników ani polityk działającego ZDS.
begin;

create table if not exists public.vitaup_child_codes (
  code_hash bytea primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  family_id uuid not null references public.families(id) on delete cascade,
  issuer_id uuid not null,
  expires_at timestamptz not null,
  used_at timestamptz
);
create index if not exists vitaup_child_codes_member_idx on public.vitaup_child_codes(member_id);
alter table public.vitaup_child_codes enable row level security;
revoke all on table public.vitaup_child_codes from public, anon, authenticated;

create table if not exists public.vitaup_child_devices (
  key_hash bytea primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  family_id uuid not null references public.families(id) on delete cascade,
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index if not exists vitaup_child_devices_member_idx on public.vitaup_child_devices(member_id);
alter table public.vitaup_child_devices enable row level security;
revoke all on table public.vitaup_child_devices from public, anon, authenticated;

create or replace function public.vitaup_issue_child_code(p_member_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  target_family uuid;
  code text;
  expires timestamptz := now() + interval '15 minutes';
begin
  select m.family_id into target_family from public.members m
  where m.id = p_member_id and m.role = 'dziecko' and public.is_parent(m.family_id);
  if target_family is null then raise insufficient_privilege using message = 'Brak dostępu do profilu dziecka'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('vitaup-child:' || p_member_id::text, 0));
  update public.vitaup_child_codes set used_at = now()
  where member_id = p_member_id and used_at is null;

  code := pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '');
  insert into public.vitaup_child_codes(code_hash, member_id, family_id, issuer_id, expires_at)
  values (pg_catalog.sha256(pg_catalog.convert_to(code, 'UTF8')), p_member_id, target_family, auth.uid(), expires);
  return pg_catalog.jsonb_build_object('code', code, 'expires_at', expires);
end;
$$;

create or replace function public.vitaup_connect_child(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  code_digest bytea;
  target_member uuid;
  target_family uuid;
  device_key text;
begin
  if p_code is null or p_code !~ '^[0-9a-f]{32}$' then
    raise invalid_parameter_value using message = 'VITAUP_PAIR_INVALID';
  end if;
  code_digest := pg_catalog.sha256(pg_catalog.convert_to(p_code, 'UTF8'));
  select c.member_id into target_member from public.vitaup_child_codes c where c.code_hash = code_digest;
  if target_member is null then raise invalid_parameter_value using message = 'VITAUP_PAIR_INVALID'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('vitaup-child:' || target_member::text, 0));
  update public.vitaup_child_codes c set used_at = now()
  where c.code_hash = code_digest and c.used_at is null and c.expires_at > now()
    and exists (select 1 from public.members m where m.id = c.member_id and m.family_id = c.family_id and m.role = 'dziecko')
    and exists (select 1 from public.members m where m.user_id = c.issuer_id and m.family_id = c.family_id and m.role = 'rodzic')
  returning c.family_id into target_family;
  if target_family is null then raise invalid_parameter_value using message = 'VITAUP_PAIR_INVALID'; end if;

  device_key := pg_catalog.replace(pg_catalog.gen_random_uuid()::text || pg_catalog.gen_random_uuid()::text, '-', '');
  insert into public.vitaup_child_devices(key_hash, member_id, family_id, expires_at)
  values (pg_catalog.sha256(pg_catalog.convert_to(device_key, 'UTF8')), target_member, target_family, now() + interval '90 days');
  return pg_catalog.jsonb_build_object('device_key', device_key);
end;
$$;

create or replace function public.vitaup_read_child_device(p_key text, p_after date default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  target public.members%rowtype;
  family_name text;
  legacy jsonb := '{}'::jsonb;
  shared jsonb := '{}'::jsonb;
  settings jsonb := '{}'::jsonb;
  journal jsonb;
  profile jsonb;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$' then
    raise insufficient_privilege using message = 'VITAUP_DEVICE_INVALID';
  end if;
  select m.* into target from public.vitaup_child_devices d
  join public.members m on m.id = d.member_id and m.family_id = d.family_id and m.role = 'dziecko'
  where d.key_hash = pg_catalog.sha256(pg_catalog.convert_to(p_key, 'UTF8'))
    and d.revoked_at is null and d.expires_at > now();
  if target.id is null then raise insufficient_privilege using message = 'VITAUP_DEVICE_INVALID'; end if;

  select f.name into family_name from public.families f where f.id = target.family_id;

  -- Ponowne żądania stronicują tylko dziennik przypisanego dziecka.
  select coalesce(pg_catalog.jsonb_agg(d order by d.day), '[]'::jsonb) into journal
  from (select l.member_id, l.day, pg_catalog.jsonb_build_object(
    'water', l.data->'water',
    'meals', (select coalesce(pg_catalog.jsonb_object_agg(m.key, pg_catalog.jsonb_build_object(
      'done', m.value->'done', 'items', (select coalesce(pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('id', i.value->'id','name',i.value->'name') order by i.ordinality),'[]'::jsonb)
        from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(m.value->'items')='array'
          then m.value->'items' else '[]'::jsonb end) with ordinality i))), '{}'::jsonb)
      from pg_catalog.jsonb_each(case when pg_catalog.jsonb_typeof(l.data->'meals')='object'
        then l.data->'meals' else '{}'::jsonb end) m where m.key in ('sniadanie','ii','obiad','przekaska','kolacja')),
    'drinks', (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('name',i.value->'name','ml',i.value->'ml') order by i.ordinality),'[]'::jsonb)
      from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(l.data->'drinks')='array' then l.data->'drinks' else '[]'::jsonb end) with ordinality i),
    'activities', (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('name',i.value->'name','min',i.value->'min') order by i.ordinality),'[]'::jsonb)
      from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(l.data->'activities')='array' then l.data->'activities' else '[]'::jsonb end) with ordinality i)
  ) as data, l.updated_at from public.day_logs l
    where l.member_id = target.id and (p_after is null or l.day > p_after)
    order by l.day limit 250) d;

  if p_after is null then
    if pg_catalog.to_regclass('public.family_data') is not null then
      select f.data into legacy from public.family_data f where f.family_id = target.family_id and f.key = 'prof';
    end if;
    if pg_catalog.to_regclass('public.family_profiles') is not null then
      select f.data into shared from public.family_profiles f where f.family_id = target.family_id;
    end if;
    if pg_catalog.to_regclass('public.parent_data') is not null then
      select coalesce(pg_catalog.jsonb_object_agg(d.key, d.data), '{}'::jsonb) into settings
      from public.parent_data d where d.family_id = target.family_id and d.key in ('_reward', '_times');
    end if;
    select coalesce(pg_catalog.jsonb_object_agg(p.key,
      case when p.key = target.id::text then pg_catalog.jsonb_build_object('nick', p.value -> 'nick') else p.value end
    ), '{}'::jsonb) into profile
    from pg_catalog.jsonb_each(coalesce(legacy, '{}'::jsonb) || coalesce(shared, '{}'::jsonb) || settings) p
    where p.key = target.id::text or p.key in ('_reward', '_times') or left(p.key, 3) = '_m_'
       or (left(p.key, 3) = '_w_' and p.value ->> 'kid' = target.id::text);
  end if;

  return pg_catalog.jsonb_build_object(
    'member', pg_catalog.jsonb_build_object('id', target.id, 'family_id', target.family_id, 'role', 'dziecko',
      'name', target.name, 'families', pg_catalog.jsonb_build_object('name', family_name)),
    'journal', journal, 'profile', profile
  );
end;
$$;

create or replace function public.vitaup_revoke_child_devices(p_member_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.members m where m.id = p_member_id and public.is_parent(m.family_id)) then
    raise insufficient_privilege using message = 'Brak dostępu do profilu dziecka';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('vitaup-child:' || p_member_id::text, 0));
  update public.vitaup_child_codes set used_at = now() where member_id = p_member_id and used_at is null;
  update public.vitaup_child_devices set revoked_at = now() where member_id = p_member_id and revoked_at is null;
end;
$$;

create or replace function public.vitaup_disconnect_child(p_key text)
returns void language sql security definer set search_path = '' as $$
  update public.vitaup_child_devices d set revoked_at = now()
  where p_key ~ '^[0-9a-f]{64}$' and d.revoked_at is null
    and d.key_hash = pg_catalog.sha256(pg_catalog.convert_to(p_key, 'UTF8'));
$$;

revoke all on function public.vitaup_issue_child_code(uuid), public.vitaup_revoke_child_devices(uuid) from public, anon, authenticated;
grant execute on function public.vitaup_issue_child_code(uuid), public.vitaup_revoke_child_devices(uuid) to authenticated;
revoke all on function public.vitaup_connect_child(text), public.vitaup_read_child_device(text, date), public.vitaup_disconnect_child(text) from public, anon, authenticated;
grant execute on function public.vitaup_connect_child(text), public.vitaup_read_child_device(text, date), public.vitaup_disconnect_child(text) to anon, authenticated;

commit;
