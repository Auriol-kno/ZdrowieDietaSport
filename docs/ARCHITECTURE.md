# Architektura

## Warstwy

```
index.html  ── ładuje skrypty po kolei (globalne funkcje, bez modułów i bez budowania)
  config.js    adres Supabase i klucz anon (publiczny z założenia)
  sync.js      ZdsSync: klient Supabase (supabase-js z CDN), logowanie, rodzina, synchronizacja dni i family_data, kopie w bazie
  recipes.js   ZdsRecipes: dopasowanie produktów do zasad (odmiany słów, rdzenie), ocena przepisów, indeks glikemiczny
  kuchnia.js   przepisy, tryb gotowania, plan tygodnia/miesiąca, zakupy, spiżarnia, napoje (stan `ku`)
  stats.js     statystyki i podsumowanie na maila
  report.js    raport XLSX (vendor/jszip.min.js), zdjęcia przypięte do posiłków
  reward.js    monetki motywacyjne i reguły rodzica
  backup.js    kopia zapasowa: plik JSON i tabela family_backups, kopia bezpieczeństwa i cofnięcie
  czat.js      czat rodzinny i poglądowy kalendarz miesiąca
  lekarz.js    „Info od lekarza – dieta” (dane wgrywane z pliku, nie w repo)
  prosby.js    „Dania dla mnie”: prośby dziecka o danie i odpowiedzi rodzica
  app.js       stan, render, widoki Dziś/Sprawdź/Ustawienia, tryb rodzica, PIN, profile, motywy, godziny posiłków, obsługa kliknięć
styles.css   jeden arkusz; motywy przez html[data-theme], ciemne przez html[data-tone="dark"]
sw.js        service worker: najpierw sieć, potem cache `zds-vNN`; automatyczne przeładowanie po nowej wersji
data/        rules.json (zasady diety + IG), recipes.json (140 przepisów), napoje.json
tools/       gen_recipes.py – generator data/recipes.json
supabase/    schema.sql, migracje 2 i 3, testy RLS
tests/       testy Node bez zależności (recipes, sync)
```

## Stan aplikacji

- Jeden obiekt `state` w `localStorage` pod kluczem `zds.v1` (profile, dni `YYYY-MM-DD|profileId`, plan, przepisy własne, zakupy, spiżarnia, monetki, czat, prośby, notatki lekarza, godziny posiłków, motyw).
- Osobne klucze: `zds.cred` (zapamiętane logowanie), `zds.parent` (tryb rodzica), `zds.v1.przed-przywroceniem` (kopia bezpieczeństwa).
- `render()` przebudowuje widok z `state` przy każdej zmianie; akcje przez `data-action` w jednym nasłuchu kliknięć.

## Supabase

- Tabele: `families`, `members` (profile rodziny, rola rodzic/dziecko, `user_id`), `day_logs` (dzień profilu jako JSON), `measurements`, `family_data` (migracja 2), `family_backups` (migracja 3).
- RLS: dostęp tylko dla członków rodziny (`is_family_member`), część operacji tylko dla rodzica (`is_parent`). Dołączanie kodem: RPC `join_family`, `get_invite_code`, `regenerate_invite`.
- `family_data`: wiersz na klucz (`plan`, `recipes`, `pantry`, `shop`, `prof`), scalanie trójstronne pozycja po pozycji z bazą `state.famBase`. W `prof` są też wpisy specjalne: `_reward` (monetki), `_times` (godziny posiłków), `_m_<id>` (czat), `_doc_<id>` (notatki lekarza), `_w_<id>` (prośby o danie).
- Dni: synchronizacja według znacznika `u` (ostatnia zmiana wygrywa), `state.synced` pamięta wysłane wersje.

## Role i widoki

- **Dziecko** (profil `dziecko` albo telefon dziecka, tryb rodzica wyłączony): Dziś, Dla mnie (przepisy tylko do oglądania + prośby), Sprawdź; bez kcal, planu i ustawień rodziny.
- **Rodzic** (PIN): wszystko, startuje od podglądu profilu dziecka; „Mój panel” świadomie.
- `meProfile()` – profil właściciela telefonu (`state.meId`), `previewing()` – rodzic ogląda cudzy profil (pasek podglądu).

## Wydanie

Commit na `main` → GitHub Pages. Telefony pobierają nową wersję, gdy zmieni się `CACHE` w `sw.js`.
