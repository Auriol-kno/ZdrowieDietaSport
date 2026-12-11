-- Usuwanie własnego konta razem z danymi (wymóg App Store 5.1.1(v) i art. 17 RODO).
-- Uruchom w SQL Editor Supabase jako właściciel bazy: funkcja kasuje wiersz w auth.users,
-- więc musi należeć do roli postgres. Nie zmienia tabel ani polityk działającego ZDS.
--
-- Zakres: profil (członek) zalogowanego użytkownika w każdej jego rodzinie, jego dziennik,
-- pomiary, kody i telefony dziecka (kaskada po members) oraz jego wpisy w rekordzie `prof`.
-- Rodzinę i jej wspólne dane usuwamy tylko wtedy, gdy nie zostaje w niej żaden inny członek.
begin;

create or replace function public.vitaup_delete_account()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  mem record;
  prof jsonb;
  drop_keys text[];
  members_removed int := 0;
  families_removed int := 0;
begin
  if uid is null then
    raise insufficient_privilege using message = 'Brak sesji';
  end if;

  for mem in select m.id, m.family_id from public.members m where m.user_id = uid loop
    -- Wpisy tej osoby we wspólnym rekordzie rodziny: jej profil, jej wiadomości i jej cele.
    select d.data into prof
      from public.family_data d
     where d.family_id = mem.family_id and d.key = 'prof'
       for update;
    if prof is not null then
      select coalesce(pg_catalog.array_agg(p.key), '{}'::text[]) into drop_keys
        from pg_catalog.jsonb_each(prof) p
       where p.key = mem.id::text
          or (pg_catalog.left(p.key, 3) = '_m_' and p.value ->> 'from' = mem.id::text)
          or (pg_catalog.left(p.key, 3) = '_w_' and p.value ->> 'kid' = mem.id::text);
      if pg_catalog.array_length(drop_keys, 1) > 0 then
        update public.family_data
           set data = prof - drop_keys
         where family_id = mem.family_id and key = 'prof';
      end if;
    end if;

    -- Dziennik, pomiary, kody i telefony dziecka znikają kaskadą kluczy obcych do members.
    delete from public.members where id = mem.id;
    members_removed := members_removed + 1;

    if not exists (select 1 from public.members m2 where m2.family_id = mem.family_id) then
      delete from public.family_data where family_id = mem.family_id;
      if pg_catalog.to_regclass('public.family_backups') is not null then
        execute 'delete from public.family_backups where family_id = $1' using mem.family_id;
      end if;
      if pg_catalog.to_regclass('public.parent_data') is not null then
        execute 'delete from public.parent_data where family_id = $1' using mem.family_id;
      end if;
      if pg_catalog.to_regclass('public.family_profiles') is not null then
        execute 'delete from public.family_profiles where family_id = $1' using mem.family_id;
      end if;
      delete from public.families where id = mem.family_id;
      families_removed := families_removed + 1;
    end if;
  end loop;

  delete from auth.users where id = uid;

  return pg_catalog.jsonb_build_object('members', members_removed, 'families', families_removed);
end
$$;

revoke all on function public.vitaup_delete_account() from public, anon;
grant execute on function public.vitaup_delete_account() to authenticated;
commit;
