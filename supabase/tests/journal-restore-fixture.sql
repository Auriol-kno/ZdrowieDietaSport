-- Tylko w izolowanej bazie testów. Kopia aplikacyjna dziennika, bez kont i kluczy urządzeń.
create table vitaup_journal.archive (id uuid primary key, family uuid, payload jsonb not null);
revoke all on vitaup_journal.archive from public,anon,authenticated;

-- Wycofana przez restore operacja offline nie może ponownie utworzyć skasowanego wpisu.
create table vitaup_journal.retired_request(id uuid primary key, member_id uuid not null);
create function vitaup_journal.reject_retired() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if exists(select from vitaup_journal.retired_request where id=new.request_id) then
   raise exception using errcode='40001',message='Journal restored; reload';
 end if;
 return new;
end $$;
create trigger reject_retired before insert on vitaup_journal.receipts for each row execute function vitaup_journal.reject_retired();

create function vitaup_journal.capture(fid uuid) returns jsonb language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('app','ZdrowieDietaSport','format',1,'state',jsonb_build_object(
 'fam',jsonb_build_object('id',fid),'profiles',(select jsonb_agg(jsonb_build_object('id',id,'role',role,'name',name) order by id) from public.members where family_id=fid),
 'plan',coalesce((select data from public.family_data where family_id=fid and key='plan'),'{}'),
 'shop',coalesce((select data from public.family_data where family_id=fid and key='shop'),'{"checked":{}}'),
 'pantry',coalesce((select data->'list' from public.family_data where family_id=fid and key='pantry'),'[]'),
 'recipes',coalesce((select jsonb_agg(r.value order by r.key) from public.family_data f cross join lateral jsonb_each(f.data) r where family_id=fid and f.key='recipes'),'[]'),
 'days',(select coalesce(jsonb_object_agg(day::text||'|'||member_id::text,data),'{}') from public.day_logs join public.members on members.id=member_id where family_id=fid)),
 'journalVersions',(select coalesce(jsonb_agg(to_jsonb(r) order by seq),'[]') from vitaup_journal.receipts r join public.members m on m.id=r.member_id where m.family_id=fid),
 'managed',(select coalesce(jsonb_agg(day::text||'|'||member_id::text order by day,member_id),'[]') from public.day_logs join public.members on members.id=member_id where family_id=fid and vitaup_managed))
$$;

create function public.fixture_export(fid uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare ref uuid:=gen_random_uuid(); file jsonb;
begin
 if not public.is_parent(fid) then raise insufficient_privilege; end if;
 file:=vitaup_journal.capture(fid);
 insert into vitaup_journal.archive values(ref,fid,file);
 return jsonb_build_object('id',ref,'file',file);
end $$;

create function public.fixture_restore(fid uuid, backup_id uuid, file jsonb, preview_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare before_file jsonb; safety jsonb;
begin
 if not public.is_parent(fid) then raise insufficient_privilege; end if;
 lock table public.members in share mode;
 lock table public.day_logs,public.family_data,vitaup_journal.receipts in share row exclusive mode;
 if not exists(select from vitaup_journal.archive a where a.id=backup_id and family=fid and a.payload=file) then raise exception 'Unknown or damaged archive'; end if;
 before_file:=vitaup_journal.capture(fid);
 if file#>'{state,profiles}' is distinct from before_file#>'{state,profiles}' then raise exception 'Membership changed'; end if;
 if preview_id is null then return public.fixture_export(fid); end if;
 if not exists(select from vitaup_journal.archive a where a.id=preview_id and family=fid and a.payload=before_file) then raise exception 'Expired preview'; end if;
 safety:=public.fixture_export(fid);
 insert into vitaup_journal.retired_request select request_id,member_id from vitaup_journal.receipts where member_id in(select id from public.members where family_id=fid) on conflict do nothing;
 delete from vitaup_journal.retired_request t where t.member_id in(select id from public.members where family_id=fid) and t.id in(select (r->>'request_id')::uuid from jsonb_array_elements(file->'journalVersions') r);
 insert into public.family_data(family_id,key,data) values
 (fid,'plan',file#>'{state,plan}'),(fid,'shop',file#>'{state,shop}'),
 (fid,'pantry',jsonb_build_object('list',file#>'{state,pantry}')),
 (fid,'recipes',(select coalesce(jsonb_object_agg(r->>'id',r),'{}') from jsonb_array_elements(file#>'{state,recipes}') r))
 on conflict(family_id,key) do update set data=excluded.data;
 delete from vitaup_journal.receipts where member_id in(select id from public.members where family_id=fid);
 delete from public.day_logs where member_id in(select id from public.members where family_id=fid);
 insert into public.day_logs(member_id,day,data,vitaup_managed)
 select split_part(key,'|',2)::uuid,split_part(key,'|',1)::date,value,(file->'managed') ? key from jsonb_each(file#>'{state,days}');
 insert into vitaup_journal.receipts overriding system value
 select * from jsonb_populate_recordset(null::vitaup_journal.receipts,file->'journalVersions');
 return safety;
end $$;
revoke all on function public.fixture_restore(uuid,uuid,jsonb,uuid), public.fixture_export(uuid) from public,anon;
grant execute on function public.fixture_restore(uuid,uuid,jsonb,uuid), public.fixture_export(uuid) to authenticated;
