# Zlecenie dla ChatGPT: pomiary dziecka, odczyt ze zdjęcia, notatki ze skanów zaleceń

Przygotował: Claude, 2026-12-07 · Zleceniodawca: właściciel projektu · Zadania: ZDS-010 … ZDS-013 w `.ai/TASKS.md`

## Kontekst

Rodzic chce w **panelu dziecka** (tryb rodzica → podgląd profilu dziecka → Ustawienia) prowadzić historię wzrostu i wagi dziecka, rozróżniając **dane z badania u lekarza** (wydruk z analizatora składu ciała Tanita BC-420MA) i **pomiary w domu**, oraz tworzyć **notatki ze skanów zaleceń od lekarza**. Rozwijamy to, co już jest – **niczego nie usuwamy** (dane w `state`, `family_data`, kopie zapasowe zostają zgodne).

Najpierw przeczytaj: `AGENTS.md`, `.ai/STATE.md`, `.ai/DECISIONS.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY_AUDIT.md`. Istniejący kod do rozbudowy: `lekarz.js` (sekcja „Info od lekarza – dieta”), `app.js` (`parentPanels()`, `viewProfiles()`, `setTab`), `sync.js` (`famLocal`/`famApply`, `syncAll`), `backup.js`.

## Twarde zasady

1. **Żadnych danych medycznych dziecka w repozytorium** (pomiary, zalecenia imienne, zdjęcia, PESEL, data urodzenia) – także w testach, przykładach i zrzutach. Repo i strona są publiczne. W testach używaj zmyślonych wartości.
2. **Pomiary i notatki widzi i edytuje tylko rodzic.** W widoku dziecka (`isKid()`) nie pokazujemy wagi, BMI, tkanki tłuszczowej ani wykresów.
3. **Odczyt ze zdjęcia nigdy nie zapisuje automatycznie** – zawsze ekran „Sprawdź odczytane wartości” z możliwością poprawy.
4. Bez usuwania danych: migracje tylko dodają kolumny/tabele; przy przenoszeniu najpierw kopia, stare dane zostają.
5. Bez frameworka i budowania (zwykłe skrypty). Nowy plik `.js` → `index.html` i `ASSETS` w `sw.js`; podbij `CACHE` (`zds-vNN`).
6. Testy: `node tests/recipes.test.js`, `node tests/sync.test.js` + nowe testy parserów. UI sprawdź na ekranie 390×844 w motywie jasnym i ciemnym, w widoku rodzica i dziecka.
7. Praca na gałęzi `feature/zds-010-pomiary` (itd.) i PR do `main`; właściciel scala. Po pracy wpis w `.ai/FROM_CHATGPT.md` (szablon `.ai/HANDOFF_TEMPLATE.md`), `.ai/CHANGELOG.md`, `.ai/STATE.md`, `.ai/TASKS.md`.
8. Interfejs i komunikaty po polsku.

## ZDS-010 · Pomiary dziecka (kalendarz, wykres)

- **Baza:** tabela `public.measurements` już istnieje (RLS: tylko rodzic członka – `is_parent_of_member`), dotąd nieużywana. Nowa migracja `supabase/migracja-4-pomiary.sql` **tylko dodaje kolumny**: `height_cm numeric(4,1)`, `bmi numeric(4,1)`, `fat_kg numeric(5,1)`, `ffm_kg numeric(5,1)`, `tbw_kg numeric(5,1)`, `impedance numeric(6,1)`, `clothes_kg numeric(3,1)`, `source text check (source in ('lekarz','dom')) default 'dom'`, `device text`, `doc_id text` (powiązanie z notatką), `updated_at timestamptz`. Dopisz to samo na końcu `supabase/schema.sql` i test RLS w `supabase/tests/rls_test.sql`.
- **Lokalnie:** `state.measurements = { [id]: { id, profile, day, height, weight, fat, fatMass, ffm, muscle, tbw, tbwPct, bmi, imp, clothes, source, device, docId, note, u } }` (ten sam kształt co `scan` w notatkach lekarza – patrz `DOC_SCAN` w `lekarz.js`).
- **Synchronizacja:** w `sync.js` funkcje `measList/measUpsert/measDelete` (po `member_id` = `profile.remoteId`), scalanie po `u` (ostatnia zmiana wygrywa), usuwanie jako znacznik `del`. Uruchamiać tylko gdy rola rodzica.
- **Przeniesienie bez utraty:** jednorazowo i idempotentnie skopiuj `scan` z istniejących notatek `state.docInfo` do `state.measurements` z `id = 'doc-' + docId`, `source: 'lekarz'`. Notatek nie zmieniaj.
- **UI:** w `parentPanels()` nowa zakładka obok „Ustawienia” i „🩺 Info od lekarza”: **„📏 Pomiary”** (plik `pomiary.js`):
  - kalendarz miesiąca z kropką w dniu pomiaru (kolor zależny od źródła: 🩺 lekarz / 🏠 dom),
  - lista wpisów z plakietką źródła i zmianą względem poprzedniego pomiaru,
  - wykres wagi i wzrostu w czasie (prosty SVG, bez bibliotek), punkty „lekarz” wyróżnione,
  - formularz dodawania/edycji (data, źródło, wzrost, waga, opcjonalnie pola składu ciała; BMI liczone automatycznie), usuwanie z potwierdzeniem (`askConfirm`).
- **Kopia zapasowa:** `backupPayload()` już kopiuje cały `state` – sprawdź, że przywracanie nie gubi `measurements`.
- **Opcjonalnie (do decyzji właściciela):** centyle BMI dla wieku na wykresie – tylko z wiarygodnego źródła (siatki centylowe OLAF/WHO), z dopiskiem „ocenia lekarz”. Jeśli brak pewnego źródła danych – nie dodawaj.

## ZDS-011 · Odczyt wydruku z wagi ze zdjęcia

- Przycisk „📷 Ze zdjęcia wydruku” w formularzu pomiaru.
- PWA nie ma dostępu do rozpoznawania tekstu Apple (Vision). Teraz: rozpoznawanie w przeglądarce (np. Tesseract.js z modelem `eng`; wydruk Tanita jest po angielsku). Bibliotekę trzymaj w `vendor/` (przypięta wersja), nie z CDN bez SRI. Później, w wersji natywnej (Capacitor), Apple Vision – zostaw interfejs `readText(image) → Promise<string>` do podmiany.
- Parser `parseTanita(text)` w osobnym pliku z testami (`tests/tanita.test.js`, zmyślone wartości): data i godzina (`03/DEC/2026 20:40`), `HEIGHT`, `CLOTHES WEIGHT`, `WEIGHT`, `FAT %`, `FAT MASS`, `FFM`, `MUSCLE MASS`, `TBW`, `TBW %`, `BMI`, `IMPEDANCE`, `DESIRABLE RANGE`. Odporny na typowe błędy OCR (`O`↔`0`, `kg`→`k9`, przecinek/kropka).
- Ekran potwierdzenia: odczytane pola w formularzu, puste pola zaznaczone, źródło domyślnie „🩺 badanie u lekarza”, urządzenie „Tanita BC-420MA”.
- Zdjęcia wydruku nie są zapisywane (albo tylko lokalnie, za zgodą).

## ZDS-012 · Notatki ze skanów zaleceń

- W „🩺 Info od lekarza” przycisk **„+ Notatka ze zdjęć”**: kilka zdjęć stron → odczyt tekstu (jak w ZDS-011, model `pol`) → edytor: data wizyty, lekarz/placówka, tytuł, treść podzielona na sekcje (nagłówki z dokumentu, listy numerowane i punktowane → `blocks` w formacie `lekarz.js`).
- **Automatyczne zamazanie przed zapisem:** PESEL (11 cyfr), data urodzenia, numer dokumentu, adresy – z informacją, co usunięto.
- Notatka zapisywana w istniejącym formacie `state.docInfo[id]` (synchronizacja `family_data.prof._doc_<id>` już działa). Import z pliku `.json` zostaje.
- Zdjęcia stron: domyślnie nie zapisujemy; opcja „zachowaj na tym telefonie”. Nigdy w repo.
- **„Zaproponuj zmiany w zasadach”:** porównanie treści notatki z `data/rules.json` (produkty z list „włączyć / nie jeść”) i lista proponowanych zmian. Na razie tylko wyświetlenie dla rodzica (zasady w repo zmienia właściciel z agentem), bez automatycznych zmian.

## ZDS-013 · Notatki i ustawienia rodzica tylko dla rodzica (bezpieczeństwo)

- Teraz `family_data` może zmieniać każdy członek rodziny, więc dziecko technicznie mogłoby zmienić notatki, monetki czy godziny (`docs/SECURITY_AUDIT.md`, punkt 4).
- Migracja (tylko dodająca): tabela `public.parent_data (family_id, key, data jsonb, updated_at)` z RLS: odczyt członkowie rodziny, zapis tylko `is_parent`. Przenieś tam `_doc_*`, `_reward`, `_times`: **najpierw kopia**, aplikacja czyta z nowej tabeli i jako zapas ze starych wpisów w `prof`; starych wpisów nie usuwaj w tym zadaniu.

## Kryteria odbioru

- Testy przechodzą; nowe testy parsera i synchronizacji pomiarów.
- Dwie dotychczasowe wizyty widoczne w Pomiarach jako „🩺 badanie u lekarza”, notatki bez zmian.
- Widok dziecka nie pokazuje żadnych liczb z wagi.
- W PR: lista migracji do uruchomienia przez właściciela w Supabase (SQL Editor) i informacja, czego nie sprawdzono na iPhonie.
