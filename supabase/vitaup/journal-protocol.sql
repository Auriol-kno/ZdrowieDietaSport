-- Projekt do prób na kopii schematu. Właściciel day_logs wykonuje całą transakcję.
begin;
do $$ begin
  if current_user <> pg_get_userbyid((select relowner from pg_class where oid='public.day_logs'::regclass)) then
    raise exception 'Run as day_logs owner';
  end if;
end $$;
create schema vitaup_journal;
revoke all on schema vitaup_journal from public, anon, authenticated;
alter table public.day_logs add column vitaup_managed boolean not null default false;
create table vitaup_journal.receipts (
  request_id uuid primary key, actor uuid not null, member_id uuid not null, day date not null,
  meal text not null, item uuid not null, previous uuid, name text not null,
  seq bigint generated always as identity
);
create index on vitaup_journal.receipts(member_id,day,meal,item,seq desc);
revoke all on vitaup_journal.receipts from public, anon, authenticated;

-- Trigger invoker: PostgREST działa jako authenticated, a kontrolowane RPC jako właściciel.
create function vitaup_journal.guard_day() returns trigger language plpgsql
set search_path = pg_catalog as $$
begin
  if current_user <> pg_get_userbyid((select relowner from pg_class where oid=tg_relid)) then
    if (tg_op <> 'INSERT' and old.vitaup_managed) or
       (tg_op <> 'DELETE' and new.vitaup_managed) then
      raise exception using errcode='40001', message='Journal protocol required; reload and reconcile local edits';
    end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
create trigger vitaup_guard before insert or update or delete on public.day_logs
for each row execute function vitaup_journal.guard_day();

create function vitaup_journal.change(actor_id uuid,p_member uuid,p_day date,p_meal text,p_item uuid,
    p_previous uuid,p_name text,p_request uuid) returns void language plpgsql security definer
set search_path = pg_catalog as $$
declare
  doc jsonb; meals jsonb; slot jsonb; items jsonb; pos integer;
  last_version uuid; receipt vitaup_journal.receipts%rowtype;
begin
  if p_day is null or p_request is null or p_item is null or p_meal is null or
     p_meal not in ('sniadanie','ii','obiad','przekaska','kolacja') or
     p_name is null or length(trim(p_name)) not between 1 and 240 then raise exception 'Invalid operation'; end if;
  insert into public.day_logs(member_id,day) values(p_member,p_day) on conflict do nothing;
  select data into strict doc from public.day_logs where member_id=p_member and day=p_day for update;
  select * into receipt from vitaup_journal.receipts where request_id=p_request;
  if found then
    if (receipt.actor,receipt.member_id,receipt.day,receipt.meal,receipt.item,receipt.previous,receipt.name)
       is distinct from (actor_id,p_member,p_day,p_meal,p_item,p_previous,p_name) then
      raise exception 'Request ID already used';
    end if;
    return;
  end if;
  meals := coalesce(doc->'meals','{}');
  slot := coalesce(meals->p_meal,'{"done":false}');
  items := coalesce(slot->'items','[]');
  if jsonb_typeof(doc)<>'object' or jsonb_typeof(meals)<>'object' or
     jsonb_typeof(slot)<>'object' or jsonb_typeof(items)<>'array' then raise exception 'Unsupported journal shape'; end if;
  select (ordinality-1)::integer into pos from jsonb_array_elements(items) with ordinality
    where value->>'id'=p_item::text;
  select request_id into last_version from vitaup_journal.receipts where
    member_id=p_member and day=p_day and meal=p_meal and item=p_item order by seq desc limit 1;
  if p_previous is null and pos is null and last_version is null then
    items := items || jsonb_build_array(jsonb_build_object('id',p_item,'name',trim(p_name)));
  elsif p_previous is not null and pos is not null and last_version=p_previous then
    items := jsonb_set(items,array[pos::text,'name'],to_jsonb(trim(p_name)));
  else
    raise exception using errcode='40001',message='Entry changed; reconcile';
  end if;
  slot := jsonb_set(slot,'{items}',items);
  doc := jsonb_set(doc,'{meals}',jsonb_set(meals,array[p_meal],slot));
  doc := jsonb_set(doc,'{u}',to_jsonb(floor(extract(epoch from clock_timestamp())*1000)::bigint));
  update public.day_logs set data=doc,vitaup_managed=true where member_id=p_member and day=p_day;
  insert into vitaup_journal.receipts(request_id,actor,member_id,day,meal,item,previous,name)
    values(p_request,actor_id,p_member,p_day,p_meal,p_item,p_previous,p_name);
end $$;
create function public.vitaup_meal_change(p_member uuid,p_day date,p_meal text,p_item uuid,
    p_previous uuid,p_name text,p_request uuid) returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  if auth.uid() is null or not public.can_access_member(p_member) then raise insufficient_privilege; end if;
  perform vitaup_journal.change(auth.uid(),p_member,p_day,p_meal,p_item,p_previous,p_name,p_request);
end $$;
revoke all on function public.vitaup_meal_change(uuid,date,text,uuid,uuid,text,uuid) from public, anon, authenticated;
commit;
