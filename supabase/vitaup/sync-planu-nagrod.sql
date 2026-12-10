-- Bez zmiany istniejących tabel: wersjonowany zapis planu i reguły nagród.
-- Funkcje uruchamiają się z uprawnieniami klienta i istniejącymi regułami RLS.
create or replace function public.vitaup_write_plan(
  p_family uuid, p_expected timestamptz, p_plan jsonb
) returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare saved public.family_data%rowtype;
begin
  if auth.uid() is null or not public.is_family_member(p_family) then
    raise exception 'VITAUP_ACCESS_DENIED' using errcode = '42501';
  end if;
  if jsonb_typeof(p_plan) <> 'object' or pg_column_size(p_plan) > 1024*1024 then
    raise exception 'VITAUP_INVALID_PLAN' using errcode = '22023';
  end if;
  if p_expected is null then
    insert into public.family_data(family_id,key,data) values (p_family,'plan',p_plan)
      on conflict (family_id,key) do nothing returning * into saved;
  else
    update public.family_data set data=p_plan where family_id=p_family
      and key='plan' and updated_at=p_expected returning * into saved;
  end if;
  if found then return jsonb_build_object('status','saved','updated_at',saved.updated_at); end if;
  select * into saved from public.family_data where family_id=p_family and key='plan';
  return jsonb_build_object('status','conflict','updated_at',saved.updated_at,'data',saved.data);
end $$;

create or replace function public.vitaup_write_reward(
  p_family uuid, p_expected timestamptz, p_reward jsonb
) returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare saved public.family_data%rowtype;
begin
  if auth.uid() is null or not public.is_parent(p_family) then
    raise exception 'VITAUP_PARENT_REQUIRED' using errcode = '42501';
  end if;
  if jsonb_typeof(p_reward) <> 'object' or pg_column_size(p_reward) > 16384
    or jsonb_typeof(p_reward->'perDay') <> 'number'
    or (p_reward->>'perDay')::numeric < 0 or (p_reward->>'perDay')::numeric > 100 then
    raise exception 'VITAUP_INVALID_REWARD' using errcode = '22023';
  end if;
  if p_expected is null then
    insert into public.family_data(family_id,key,data)
      values (p_family,'prof',jsonb_build_object('_reward',p_reward))
      on conflict (family_id,key) do nothing returning * into saved;
  else
    update public.family_data set data=jsonb_set(data,'{_reward}',p_reward,true)
      where family_id=p_family and key='prof' and updated_at=p_expected returning * into saved;
  end if;
  if found then return jsonb_build_object('status','saved','updated_at',saved.updated_at); end if;
  select * into saved from public.family_data where family_id=p_family and key='prof';
  return jsonb_build_object('status','conflict','updated_at',saved.updated_at,'reward',saved.data->'_reward');
end $$;

-- Odczyt wyłącznie reguły nagród, bez prywatnej reszty family_data.prof.
create or replace function public.vitaup_read_reward(fid uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not public.is_family_member(fid) then
    raise exception 'VITAUP_ACCESS_DENIED' using errcode = '42501';
  end if;
  return (select data->'_reward' from public.family_data where family_id=fid and key='prof');
end $$;

revoke all on function public.vitaup_write_plan(uuid,timestamptz,jsonb) from public,anon;
revoke all on function public.vitaup_write_reward(uuid,timestamptz,jsonb) from public,anon;
revoke all on function public.vitaup_read_reward(uuid) from public,anon;
grant execute on function public.vitaup_write_plan(uuid,timestamptz,jsonb) to authenticated;
grant execute on function public.vitaup_write_reward(uuid,timestamptz,jsonb) to authenticated;
grant execute on function public.vitaup_read_reward(uuid) to authenticated;
