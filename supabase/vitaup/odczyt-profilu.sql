-- Opcjonalna projekcja danych wspólnych dla VitaUp na starszym schemacie ZDS.
-- Dodaje RPC. ZDS nadal czyta i zapisuje swoje dotychczasowe tabele.
begin;

create or replace function public.vitaup_legacy_profile(fid uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  viewer uuid;
  parent boolean;
  profile jsonb;
begin
  select m.id, m.role = 'rodzic' into viewer, parent
  from public.members m where m.family_id = fid and m.user_id = auth.uid();
  if viewer is null then raise insufficient_privilege using message = 'Brak dostępu do rodziny'; end if;

  select d.data into profile
  from public.family_data d where d.family_id = fid and d.key = 'prof';

  return coalesce(
    (select pg_catalog.jsonb_object_agg(p.key,
      case when p.key ~ '^[0-9a-f-]{36}$' then pg_catalog.jsonb_build_object('nick', p.value -> 'nick')
           else p.value end)
    from pg_catalog.jsonb_each(coalesce(profile, '{}'::jsonb)) p
    where p.key in ('_reward', '_times')
       or left(p.key, 3) = '_m_'
       or (left(p.key, 3) = '_w_' and (parent or p.value ->> 'kid' = viewer::text))
       or p.key = viewer::text
       or (parent and p.key ~ '^[0-9a-f-]{36}$')), '{}'::jsonb);
end
$$;

revoke all on function public.vitaup_legacy_profile(uuid) from public, anon;
grant execute on function public.vitaup_legacy_profile(uuid) to authenticated;
commit;
