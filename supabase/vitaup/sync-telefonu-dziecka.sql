-- Użyj po parowanie-dziecka.sql. Token jest losowy, sprawdzany przez hash i wygasa.
create or replace function public.vitaup_read_child_plan(p_key text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare fid uuid; r public.family_data%rowtype;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$' then raise insufficient_privilege using message='VITAUP_DEVICE_INVALID'; end if;
  select d.family_id into fid from public.vitaup_child_devices d join public.members m
    on m.id=d.member_id and m.family_id=d.family_id and m.role='dziecko'
    where d.key_hash=pg_catalog.sha256(pg_catalog.convert_to(p_key,'UTF8'))
      and d.revoked_at is null and d.expires_at>now();
  if fid is null then raise insufficient_privilege using message='VITAUP_DEVICE_INVALID'; end if;
  select * into r from public.family_data where family_id=fid and key='plan';
  return pg_catalog.jsonb_build_object('data',coalesce(r.data,'{}'::jsonb),'updated_at',r.updated_at);
end $$;

create or replace function public.vitaup_write_child_day(
  p_key text,p_day date,p_expected timestamptz,p_data jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare mid uuid; r public.day_logs%rowtype;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$' then raise insufficient_privilege using message='VITAUP_DEVICE_INVALID'; end if;
  select d.member_id into mid from public.vitaup_child_devices d join public.members m
    on m.id=d.member_id and m.family_id=d.family_id and m.role='dziecko'
    where d.key_hash=pg_catalog.sha256(pg_catalog.convert_to(p_key,'UTF8'))
      and d.revoked_at is null and d.expires_at>now();
  if mid is null then raise insufficient_privilege using message='VITAUP_DEVICE_INVALID'; end if;
  if p_day is null or p_day>(now() at time zone 'Europe/Warsaw')::date or pg_catalog.jsonb_typeof(p_data)<>'object'
    or pg_catalog.jsonb_typeof(p_data->'meals')<>'object' or pg_catalog.pg_column_size(p_data)>1048576
    or (p_data?'water' and pg_catalog.jsonb_typeof(p_data->'water')<>'number')
    or (p_data?'drinks' and pg_catalog.jsonb_typeof(p_data->'drinks')<>'array')
    or (p_data?'activities' and pg_catalog.jsonb_typeof(p_data->'activities')<>'array') then
    raise invalid_parameter_value using message='VITAUP_INVALID_DAY';
  end if;
  if p_expected is null then
    insert into public.day_logs(member_id,day,data) values(mid,p_day,p_data)
      on conflict (member_id,day) do nothing returning * into r;
  else
    update public.day_logs set data=p_data where member_id=mid and day=p_day and updated_at=p_expected returning * into r;
  end if;
  if found then return pg_catalog.jsonb_build_object('status','saved','updated_at',r.updated_at); end if;
  select * into r from public.day_logs where member_id=mid and day=p_day;
  return pg_catalog.jsonb_build_object('status','conflict','updated_at',r.updated_at,'data',r.data);
end $$;

create or replace function public.vitaup_write_child_plan(
  p_key text,p_expected timestamptz,p_plan jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare fid uuid; r public.family_data%rowtype;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$' then raise insufficient_privilege using message='VITAUP_DEVICE_INVALID'; end if;
  select d.family_id into fid from public.vitaup_child_devices d join public.members m
    on m.id=d.member_id and m.family_id=d.family_id and m.role='dziecko'
    where d.key_hash=pg_catalog.sha256(pg_catalog.convert_to(p_key,'UTF8'))
      and d.revoked_at is null and d.expires_at>now();
  if fid is null then raise insufficient_privilege using message='VITAUP_DEVICE_INVALID'; end if;
  if pg_catalog.jsonb_typeof(p_plan)<>'object' or pg_catalog.pg_column_size(p_plan)>1048576 then
    raise invalid_parameter_value using message='VITAUP_INVALID_PLAN';
  end if;
  if p_expected is null then
    insert into public.family_data(family_id,key,data) values(fid,'plan',p_plan)
      on conflict (family_id,key) do nothing returning * into r;
  else
    update public.family_data set data=p_plan where family_id=fid and key='plan' and updated_at=p_expected returning * into r;
  end if;
  if found then return pg_catalog.jsonb_build_object('status','saved','updated_at',r.updated_at); end if;
  select * into r from public.family_data where family_id=fid and key='plan';
  return pg_catalog.jsonb_build_object('status','conflict','updated_at',r.updated_at,'data',r.data);
end $$;

revoke all on function public.vitaup_read_child_plan(text),
  public.vitaup_write_child_day(text,date,timestamptz,jsonb),
  public.vitaup_write_child_plan(text,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.vitaup_read_child_plan(text),
  public.vitaup_write_child_day(text,date,timestamptz,jsonb),
  public.vitaup_write_child_plan(text,timestamptz,jsonb) to anon,authenticated;
