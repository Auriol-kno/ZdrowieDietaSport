# AGENTS.md – informacje dla AI i programistów

**ZdrowieDietaSport** to rodzinna aplikacja PWA do prowadzenia diety dziecka według zaleceń dietetyka: dziennik posiłków, woda, napoje, ruch, plan tygodnia, przepisy (Thermomix TM6, air fryer), sprawdzanie produktów, monetki motywacyjne, czat rodzinny i synchronizacja między telefonami rodziny.
Język interfejsu i treści: **polski**. Styl: pastelowe, miękkie „wypukłe” karty (neumorfizm), duże pola dotyku.

- Repo: `Auriol-kno/ZdrowieDietaSport`, gałąź `main`. Publikacja: GitHub Pages, https://auriol-kno.github.io/ZdrowieDietaSport/ (repozytorium i strona są **publiczne**).
- „Scal” / „opublikuj” od właściciela = commit i push na `main` (sprawdź `git ls-remote origin main`).
- **VitaUp (iOS, Capacitor):** osobna gałąź `release/vitaup`, nie scalać do `main`. **Zacznij od `docs/VITAUP_STAN_APLIKACJI.md`** — pełna lista funkcji, pułapek i sposobu wydawania (stan 15.12.2026). Dalej: `docs/VITAUP_HANDOFF_2026-12-13.md`, `CLAUDE.md`. Starsze: `.ai/FROM_CLAUDE.md`, `docs/VITAUP_IOS.md`.
- Backend: Supabase (region UE), tylko klucz `anon` w `config.js`. **Nigdy** nie używaj ani nie proś o klucz `service_role`.

## Zanim zaczniesz

1. Przeczytaj `.ai/STATE.md`, `.ai/TASKS.md` i ostatnie wpisy `.ai/CHANGELOG.md`.
2. Pobierz najnowsze `main` (`git pull`). Nie opieraj pracy na pamięci czatu.
3. Szczegóły budowy: `docs/ARCHITECTURE.md`. Baza produktów i przepisów: `docs/FOOD_DATABASE.md`. Bezpieczeństwo: `docs/SECURITY_AUDIT.md`. Plan App Store: `docs/APPSTORE_ROADMAP.md`.
4. Przekazanie pracy innemu agentowi: `.ai/HANDOFF_TEMPLATE.md`, wpis do `.ai/FROM_CLAUDE.md` albo `.ai/FROM_CHATGPT.md`.

## Zasady pracy

- Bez frameworka i bez kroku budowania: zwykłe skrypty ładowane w `index.html` w ustalonej kolejności (globalne funkcje). Nowy plik `.js` dopisz do `index.html` **i** do `ASSETS` w `sw.js`.
- Każda zmiana plików aplikacji: podbij `CACHE` w `sw.js` (`zds-vNN`), inaczej telefony zostaną na starej wersji.
- Testy przed commitem: `node tests/recipes.test.js` i `node tests/sync.test.js`. Zmiany UI sprawdzaj w przeglądarce (Playwright/Chrome, ekran 390×844) w motywie jasnym i ciemnym oraz w widoku dziecka i rodzica.
- Zachowaj zgodność danych: `localStorage` `zds.v1`, format kopii zapasowej (`format: 1`), klucze w `family_data`. Migracja danych = test.
- **Prywatność:** nie wpisuj do repozytorium danych medycznych dziecka (waga, pomiary, zalecenia imienne, PESEL, data urodzenia, zdjęcia). Notatki od lekarza wgrywa się w aplikacji z pliku `.json` i trzyma w prywatnej bazie rodziny.
- Zasady diety w `data/rules.json` pochodzą od dietetyka. Uzupełnienia, których nie było w zaleceniach, oznaczaj w `uzupelnienia` jako „do potwierdzenia u dietetyka”.
- Wiadomości commitów po polsku, z opisem „co i po co”. Odpowiedzi dla właściciela po polsku, krótko, z uczciwą informacją, co sprawdzono, a czego nie (np. „nie sprawdzone na iPhonie”).

## Ustalenia właściciela (nie zmieniaj bez zgody)

- Menu: Dziś, Plan, Przepisy, Sprawdź. U dziecka: Dziś, Dla mnie, Sprawdź (bez Planu).
- Pomarańczowa zębatka ustawień w rogu nagłówka; duży okrągły przycisk synchronizacji; obok pastylka czatu.
- Tryb rodzica: duży włącznik na górze Ustawień, PIN na klawiaturze numerycznej, zostaje włączony do ręcznego wyłączenia; po włączeniu od razu podgląd dziecka.
- Podgląd cudzego profilu zawsze wyraźnie oznaczony (pasek „Podgląd profilu”, bursztynowa ramka).
- Monetki: 7 monet po 2 zł w „fiolce” między kapsułkami Woda i Posiłki.
- Domyślne godziny posiłków: 7:00, 10:00, 13:00, 16:00, 19:00 (rodzic może zmienić).
- Mleko 2% pierwsze na liście napojów. Kawa tylko dla dorosłych.
