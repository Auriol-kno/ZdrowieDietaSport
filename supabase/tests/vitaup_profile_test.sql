-- Uruchom po stub_supabase.sql, bazowym schema.sql ZDS i vitaup/odczyt-profilu.sql.
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000101', 'owner@example.invalid'),
  ('00000000-0000-0000-0000-000000000102', 'child@example.invalid'),
  ('00000000-0000-0000-0000-000000000103', 'outside@example.invalid');
insert into public.families (id, name) values ('00000000-0000-0000-0000-000000000201', 'Rodzina testowa');
insert into public.members (id, family_id, user_id, name, role) values
  ('00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000101', 'Profil A', 'rodzic'),
  ('00000000-0000-0000-0000-000000000302', '00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000102', 'Profil B', 'dziecko');
insert into public.family_data (family_id, key, data) values
  ('00000000-0000-0000-0000-000000000201', 'prof',
   '{"_doc_test":{"synthetic":true},"_times":{},"_reward":{},"_m_one":{"text":"Test"},
     "_w_one":{"kid":"00000000-0000-0000-0000-000000000302"},"_w_other":{"kid":"someone"},
     "00000000-0000-0000-0000-000000000302":{"nick":"Test","kg":55}}');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000102';
do $$
declare data jsonb := public.vitaup_legacy_profile('00000000-0000-0000-0000-000000000201');
begin
  if data ? '_doc_test' or data ? '_w_other' or data -> '00000000-0000-0000-0000-000000000302' ? 'kg'
     or not (data ?& array['_times','_reward','_m_one','_w_one']) then
    raise exception 'Projekcja dziecka zawiera niewłaściwe pola: %', data;
  end if;
end $$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000103';
do $$
begin
  perform public.vitaup_legacy_profile('00000000-0000-0000-0000-000000000201');
  raise exception 'Konto spoza rodziny odczytało projekcję';
exception when insufficient_privilege then null;
end $$;
reset role;
do $$
begin
  if not exists (select 1 from public.family_data where key = 'prof' and data ? '_doc_test') then
    raise exception 'Oryginalny zapis ZDS zmienił się';
  end if;
end $$;
rollback;
