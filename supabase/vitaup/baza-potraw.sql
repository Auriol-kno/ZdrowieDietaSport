-- Baza potraw rodziny edytowana z panelu rodzica VitaUp (klucz `recipes` w family_data).
-- Uruchom w SQL Editor Supabase. Zapis wolno tylko rodzicowi tej rodziny; dziecko i telefon
-- dziecka mogą bazę czytać, ale nie zmieniać. Wzór i zachowanie jak w sync-planu-nagrod.sql.
begin;

create or replace function public.vitaup_write_recipes(
  p_family uuid, p_expected timestamptz, p_recipes jsonb
) returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare saved public.family_data%rowtype;
begin
  if auth.uid() is null or not exists (
    select 1 from public.members m
     where m.family_id = p_family and m.user_id = auth.uid() and m.role = 'rodzic'
  ) then
    raise exception 'VITAUP_ACCESS_DENIED' using errcode = '42501';
  end if;
  if jsonb_typeof(p_recipes) <> 'object' or pg_column_size(p_recipes) > 2*1024*1024 then
    raise exception 'VITAUP_INVALID_RECIPES' using errcode = '22023';
  end if;
  if p_expected is null then
    insert into public.family_data(family_id,key,data) values (p_family,'recipes',p_recipes)
      on conflict (family_id,key) do nothing returning * into saved;
  else
    update public.family_data set data=p_recipes where family_id=p_family
      and key='recipes' and updated_at=p_expected returning * into saved;
  end if;
  if found then return jsonb_build_object('status','saved','updated_at',saved.updated_at); end if;
  select * into saved from public.family_data where family_id=p_family and key='recipes';
  return jsonb_build_object('status','conflict','updated_at',saved.updated_at,'data',saved.data);
end $$;

revoke all on function public.vitaup_write_recipes(uuid,timestamptz,jsonb) from public,anon;
grant execute on function public.vitaup_write_recipes(uuid,timestamptz,jsonb) to authenticated;
commit;
