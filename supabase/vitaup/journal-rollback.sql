-- Zatrzymanie nowych operacji bez utraty potwierdzonych danych i ich ochrony.
begin;
drop function if exists public.vitaup_device_meal(text,date,text,uuid,uuid,text,uuid);
drop function if exists public.vitaup_meal_versions(uuid,date,text);
drop function if exists vitaup_journal.device_member(text);
drop function public.vitaup_meal_change(uuid,date,text,uuid,uuid,text,uuid);
-- Bezpieczna pełna dezinstalacja wyłącznie przed pierwszym zapisem.
lock table public.day_logs in access exclusive mode;
do $$ begin
  if not exists(select from vitaup_journal.receipts) and not exists(select from public.day_logs where vitaup_managed) then
    drop trigger vitaup_guard on public.day_logs;
    drop function vitaup_journal.guard_day();
    drop table vitaup_journal.receipts;
    drop function vitaup_journal.change(uuid,uuid,date,text,uuid,uuid,text,uuid);
    drop schema vitaup_journal;
    alter table public.day_logs drop column vitaup_managed;
  end if;
end $$;
commit;
