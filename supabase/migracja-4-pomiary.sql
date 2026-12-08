-- ZDS-010. Istniejące rekordy i polityki RLS pozostają w bazie.
alter table public.measurements
  add column if not exists height_cm numeric(4,1),
  add column if not exists bmi numeric(4,1),
  add column if not exists fat_kg numeric(5,1),
  add column if not exists ffm_kg numeric(5,1),
  add column if not exists tbw_kg numeric(5,1),
  add column if not exists impedance numeric(6,1),
  add column if not exists clothes_kg numeric(3,1),
  add column if not exists source text check (source in ('lekarz', 'dom')) default 'dom',
  add column if not exists device text,
  add column if not exists doc_id text,
  add column if not exists updated_at timestamptz,
  add column if not exists client_id text,
  add column if not exists deleted boolean not null default false;

create unique index if not exists measurements_client_idx
  on public.measurements (member_id, client_id);

-- Opóźniona synchronizacja nie nadpisze nowszego wpisu ani znacznika usunięcia.
create or replace function public.keep_latest_measurement() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if old.updated_at is not null and (new.updated_at is null or new.updated_at <= old.updated_at) then
    return null;
  end if;
  return new;
end $$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'measurements_latest'
                 and tgrelid = 'public.measurements'::regclass) then
    create trigger measurements_latest before update on public.measurements
      for each row execute function public.keep_latest_measurement();
  end if;
end $$;
