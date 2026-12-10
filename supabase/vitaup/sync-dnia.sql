-- VitaUp: atomowy zapis jednego istniejącego dnia z kontrolą wersji.
-- Instalować dopiero po osobnej weryfikacji aktualnej kopii ZDS i uprawnień.
-- Nie modyfikuje schematu, polityk RLS ani istniejących wierszy.
create or replace function public.vitaup_write_day(
  p_member uuid, p_day date, p_expected timestamptz, p_data jsonb
) returns jsonb
language plpgsql security invoker set search_path = public, pg_temp as $$
declare current_row public.day_logs%rowtype;
begin
  if auth.uid() is null or not public.can_access_member(p_member) then
    raise exception 'VITAUP_ACCESS_DENIED' using errcode = '42501';
  end if;
  if p_day is null or p_day > (now() at time zone 'Europe/Warsaw')::date or jsonb_typeof(p_data) <> 'object'
    or pg_column_size(p_data) > 1024 * 1024
    or jsonb_typeof(p_data->'meals') <> 'object'
    or (p_data ? 'water' and jsonb_typeof(p_data->'water') <> 'number')
    or (p_data ? 'activities' and jsonb_typeof(p_data->'activities') <> 'array')
    or (p_data ? 'drinks' and jsonb_typeof(p_data->'drinks') <> 'array') then
    raise exception 'VITAUP_INVALID_DAY' using errcode = '22023';
  end if;
  if p_expected is null then
    insert into public.day_logs(member_id, day, data)
      values (p_member, p_day, p_data)
      on conflict (member_id, day) do nothing
      returning * into current_row;
  else
    update public.day_logs set data = p_data
      where member_id = p_member and day = p_day and updated_at = p_expected
      returning * into current_row;
  end if;
  if found then
    return jsonb_build_object('status', 'saved', 'updated_at', current_row.updated_at);
  end if;
  select * into current_row from public.day_logs
    where member_id = p_member and day = p_day;
  return jsonb_build_object('status', 'conflict',
    'updated_at', current_row.updated_at, 'data', current_row.data);
end $$;

revoke all on function public.vitaup_write_day(uuid,date,timestamptz,jsonb) from public, anon;
grant execute on function public.vitaup_write_day(uuid,date,timestamptz,jsonb) to authenticated;
