-- Po parowanie-dziecka.sql i journal-protocol.sql. Nowe RPC są domyślnie zamknięte.
begin;
create function vitaup_journal.device_member(p_key text) returns uuid
language plpgsql security definer set search_path = pg_catalog as $$
declare mid uuid;
begin
  if p_key ~ '^[0-9a-f]{64}$' then
    select m.id into mid from public.vitaup_child_devices d join public.members m
      on m.id=d.member_id and m.family_id=d.family_id and m.role='dziecko'
      where d.key_hash=sha256(convert_to(p_key,'UTF8')) and d.revoked_at is null
      and d.expires_at>clock_timestamp() for share of d,m;
  end if;
  if mid is null then raise insufficient_privilege; end if;
  return mid;
end $$;
create function public.vitaup_device_meal(p_key text,p_day date,p_meal text,p_item uuid,
    p_previous uuid,p_name text,p_request uuid) returns void
language plpgsql security definer set search_path = pg_catalog as $$
declare mid uuid := vitaup_journal.device_member(p_key);
begin
  perform vitaup_journal.change(mid,mid,p_day,p_meal,p_item,p_previous,p_name,p_request);
end $$;
create function public.vitaup_meal_versions(p_member uuid,p_day date,p_key text default null)
returns table(meal text,item uuid,version uuid,name text)
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if p_key is not null then
    if p_member is distinct from vitaup_journal.device_member(p_key) then raise insufficient_privilege; end if;
  elsif auth.uid() is null or not public.can_access_member(p_member) then raise insufficient_privilege;
  end if;
  return query select distinct on(r.meal,r.item) r.meal,r.item,r.request_id,r.name
    from vitaup_journal.receipts r where r.member_id=p_member and r.day=p_day
    order by r.meal,r.item,r.seq desc;
end $$;
revoke all on function public.vitaup_device_meal(text,date,text,uuid,uuid,text,uuid),
 public.vitaup_meal_versions(uuid,date,text) from public,anon,authenticated;
commit;
