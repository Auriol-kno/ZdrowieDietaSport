-- ZDS-013. Rozdziela profil wspólny od chronionych ustawień.
-- Kopie są tworzone przed ograniczeniem dostępu do starych rekordów.
begin;

create table if not exists public.parent_data (
  family_id uuid not null references public.families(id) on delete cascade,
  key text not null check (key in ('_reward', '_times') or left(key, 5) = '_doc_' or left(key, 4) = '_kg_'),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (family_id, key)
);

create table if not exists public.family_profiles (
  family_id uuid primary key references public.families(id) on delete cascade,
  data jsonb not null default '{}'::jsonb
);

insert into public.parent_data (family_id, key, data, updated_at)
select f.family_id, p.key, p.value, f.updated_at
from public.family_data f cross join lateral jsonb_each(f.data) p
where f.key = 'prof' and (p.key in ('_reward', '_times') or left(p.key, 5) = '_doc_')
on conflict do nothing;

insert into public.parent_data (family_id, key, data, updated_at)
select f.family_id, '_kg_' || p.key, p.value -> 'kg', f.updated_at
from public.family_data f cross join lateral jsonb_each(f.data) p
where f.key = 'prof' and jsonb_typeof(p.value -> 'kg') = 'number'
  and p.key ~ '^[0-9a-f-]{36}$'
on conflict do nothing;

insert into public.family_profiles (family_id, data)
select f.family_id, coalesce(
  (select jsonb_object_agg(p.key,
      case when p.key ~ '^[0-9a-f-]{36}$' then jsonb_build_object('nick', p.value -> 'nick') else p.value end)
   from jsonb_each(f.data) p
   where left(p.key, 3) in ('_m_', '_w_') or p.key ~ '^[0-9a-f-]{36}$'
  ), '{}'::jsonb)
from public.family_data f where f.key = 'prof'
on conflict do nothing;

alter table public.parent_data enable row level security;
alter table public.family_profiles enable row level security;
revoke all on public.parent_data, public.family_profiles from public, anon;
grant select, insert, update on public.parent_data, public.family_profiles to authenticated;

create policy parent_data_select on public.parent_data for select to authenticated
  using (public.is_parent(family_id) or (key in ('_reward', '_times') and public.is_family_member(family_id)));
create policy parent_data_insert on public.parent_data for insert to authenticated
  with check (public.is_parent(family_id));
create policy parent_data_update on public.parent_data for update to authenticated
  using (public.is_parent(family_id)) with check (public.is_parent(family_id));

create trigger parent_data_touch before insert or update on public.parent_data
  for each row execute function public.touch_updated_at();

create policy family_profiles_access on public.family_profiles for all to authenticated
  using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));

-- Stare rekordy zostają jako źródło awaryjne dla rodzica.
create policy family_legacy_prof_private on public.family_data as restrictive for all to authenticated
  using (key <> 'prof' or public.is_parent(family_id))
  with check (key <> 'prof' or public.is_parent(family_id));

-- Kopie w formacie 1 mogą zawierać cały dziennik i dane medyczne.
create policy family_backups_private on public.family_backups as restrictive for all to authenticated
  using (public.is_parent(family_id)) with check (public.is_parent(family_id));

commit;
