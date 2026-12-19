# FROM_CHATGPT – przekazania od ChatGPT

Tu ChatGPT (lub inny agent spoza Claude) zostawia przekazania dla kolejnego wykonawcy. Format: `.ai/HANDOFF_TEMPLATE.md`. Najnowsze na górze.

- 2026-12-19 · ZDS-031 · W statystykach panelu rodzica dodano dwujęzyczny wydruk A4 za wybrany okres: dania i kcal w jednym wierszu, woda, napoje, aktywności i dzienne sumy. Braki oznaczono kreską, a niepełne sumy opisano. Cache zds-v123. Chromium: 14 dni na 3 stronach dla danych testowych. Do sprawdzenia AirPrint na iPhonie.

## 2026-12-11 · Codex · Aktualne przekazanie VitaUp po TestFlight 11

- **Cel i punkt startowy:** przeczytaj [pełne przekazanie](../docs/VITAUP_HANDOFF_2026-12-11.md), potem `AGENTS.md` i aktualny kod `release/vitaup`. Nie opieraj nowej pracy na historycznym stanie tej sekcji.
- **Gałąź / commit:** kod VitaUp na `release/vitaup` od `6f9ea3c` ma działający tryb lokalny, opcjonalną rodzinę ZDS, politykę prywatności i link w aplikacji; nowsze commity dokumentacyjne sprawdź na HEAD. `main` pozostaje działającą PWA ZDS i nie został zmieniony.
- **TestFlight:** tag `vitaup-testflight-11` @ `d1d2870`; przebieg 48658337367 zakończył sukcesem testy, kompilację i wysyłkę. Przetworzenie i dostępność u testerów oraz fizyczny iPhone wymagają potwierdzenia. Polityka weszła do gałęzi **po tagu**.
- **Sprawdzenie polityki:** `npm test` i `npm run ios:prepare` przeszły; CI gałęzi wydania 48724563917 zakończył się sukcesem. Cache `zds-v93`.
- **Otwarta publikacja:** usunięcie konta ZDS, dane zdrowotne i dzieci, retencja, App Privacy, zrzuty i konto recenzenckie. Płatny wariant to plan, nie wdrożona funkcja.
- **Następny krok:** test tagu 11 na iPhonie, potem praca na nowej gałęzi od najnowszego `release/vitaup`; nowe wydanie dopiero po weryfikacji konkretnego commita.

## 2026-12-08 · Codex · Panel rodzica, motyw systemowy i parowanie telefonu

- **Gałąź:** `release/vitaup`, cache `zds-v82`. Zębatka prowadzi do Ustawień. Po potwierdzeniu panelu rodzica jeden przycisk wraca do dziennika dziecka. Profil i podsekcja wybierane są w panelu. Motyw Systemowy jest domyślny, a ręczne ustawienie jest zapamiętane.
- **Parowanie:** `supabase/vitaup/parowanie-dziecka.sql` dodaje jednorazowe kody i odwoływalne połączenia telefonów. To ten sam identyfikator dziecka i ten sam dziennik `day_logs`. Klucz telefonu pozostaje w Keychain na iOS. Wersja rodzinna odświeża odczyt na ekranie Dziś. Dotychczasowy ZDS nadal obsługuje zapisy dziennika.
- **Weryfikacja:** testy Node, izolowany PostgreSQL i test mobilny Chromium z symulacją skanu. Działający projekt Supabase i fizyczny aparat iPhone’a pozostają do wdrożenia i sprawdzenia.

## 2026-12-08 · Codex · Jasny widok dziecka w VitaUp

- **Gałąź:** `release/vitaup`, cache `zds-v81`. Pierwszy wybór motywu to jasny. Systemowy i ciemny są dostępne w ustawieniach. Rodzic otwiera dziennik dziecka i potwierdza wejście do panelu przed pobraniem danych prywatnych. Dziecko ma własny dziennik i uproszczone menu.
- **Konta:** rejestracja używa Supabase Auth z istniejącej konfiguracji ZDS. Nowe konto nie przypisuje automatycznie profilu ani rodziny. Odczyt i odseparowane demo przetestowano na danych fikcyjnych. Adres powrotu po potwierdzeniu rejestracji wynika z konfiguracji Auth projektu.
- **Podgląd:** lokalna kopia w `icons/.vitaup-web/podglad-dziecko` otwiera prawdziwy tryb demo z pakietu. Logowanie i rejestracja w tej kopii są prezentacją formularzy bez przesyłania danych.

## 2026-12-08 · Codex · Ikona i paleta VitaUp

- **Gałąź:** `release/vitaup`. Ikona wybrana przez właściciela (A/02) trafia do katalogu AppIcon i zasobów PWA. Domyślne tryby jasny i ciemny mają paletę turkusową, lawendową, różową i brzoskwiniową. Cache `zds-v80`.
- **Weryfikacja:** `npm test`, `npm run ios:sync` oraz Chromium 390 × 844 z widokiem rodzica, dziecka i logowania. Podgląd Cloud serwuje kopię pakietu w lokalnie ignorowanym katalogu `icons/.vitaup-web/podglad-02`, który nie jest kopiowany do pakietu iOS. Dane w podglądzie są generowane przykładowo.
- **Następny krok:** test na iPhonie, gdy właściciel utworzy kolejny tag wydania na `release/vitaup`.

## 2026-12-08 · Codex · VitaUp iOS w GitHub Actions

- **Gałąź:** `release/vitaup`. Workflow uruchamia testy i składa aplikację iOS na runnerze macOS. Artefakt symulatora ma pustą konfigurację bazy.
- **TestFlight:** tag `vitaup-testflight-*` uruchamia podpis i wysyłkę przez App Store Connect. Konfiguracja podpisu jest odseparowana w środowisku GitHub `vitaup-testflight`.
- **Instrukcja:** `docs/VITAUP_IOS.md`. Nie uruchomiono wysyłki do Apple w tej zmianie.

## 2026-12-08 · Codex · VitaUp na iOS

- **Gałąź:** `release/vitaup`. Projekt iOS Capacitor/SPM, schemat VitaUp i skupiony na odczycie klient bazy ZDS.
- **Zakres:** logowanie istniejącym kontem, odczyt przypisanych profili i dzienników, lokalny SDK, Keychain na iOS i blokada zapisu PostgREST.
- **Zmiany w Supabase:** opcjonalne addytywne RPC `supabase/vitaup/odczyt-profilu.sql`, sprawdzone na kopii schematu z syntetycznymi wierszami. Produkcyjnych migracji nie uruchamiano.
- **Pakiet:** `npm run ios:prepare`, cache `zds-v79`. Kroki na Macu i ograniczenia są w `docs/VITAUP_IOS.md`.
- **Status:** REVIEW. Wymagane Xcode, podpis i TestFlight oraz fizyczna weryfikacja Keychain i danych rodziny.

## 2026-12-08 · Codex · VitaUp

- **Gałąź:** `demo/zds-rodzina-qr`.
- **Zmiany:** VitaUp w nagłówku, na karcie, pod ikoną PWA i w raportach. Identyfikator kopii `app: "ZdrowieDietaSport"` oraz klucze danych ZDS pozostają zgodne.
- **Kierunek:** osobna aplikacja VitaUp w TestFlight i App Store. Po sprawdzeniu zgodności wersja rodzinna użyje istniejącej bazy i profili ZDS. Publiczne demo pozostaje odseparowane.
- **Cache:** `zds-v78`.

## 2026-12-08 · Codex · Języki polski i angielski

- **Gałąź:** `demo/zds-rodzina-qr`.
- **Zmiany:** przełącznik PL / EN u góry Ustawień i ekranu startowego, lokalny wybór języka, angielski katalog treści i wyszukiwanie w obu językach w trybie EN.
- **Testy:** `npm test`, Chromium 390×844 dla rodzica i dziecka, przełączenie w obie strony i język po ponownym otwarciu strony. Nie sprawdzono fizycznego iPhone'a.
- **Cache:** `zds-v77`.

## 2026-12-08 · Codex · Demo rodzinne

- **Gałąź:** `demo/zds-rodzina-qr`. Zawiera ZDS-010–013 i oddzielny interfejs kont testowych z API demo.
- **Zakres:** wybór przestrzeni, dodawanie osób, zaproszenia kodem i QR, sesje w ciasteczkach, role i izolacja rodziny. Demo wymaga dedykowanego prywatnego Vercel Blob. Lokalnie korzysta z osobnego pliku poza repo.
- **KlasaUP 4:** przegląd `v2/src/core/sync.ts` i `v2/src/syncUI.tsx` w `7e513fe`. W ZDS role są przypisywane do konkretnego profilu, a zaproszenie ma 24 godziny ważności. Demo używa loginów testowych bez poczty i ciasteczek zarządzanych przez serwer.
- **Uruchomienie i wdrożenie:** `docs/DEMO_RODZINA.md`. Nigdy nie kieruj demo do produkcyjnej bazy.
- **Testy:** `npm test`, RLS na PostgreSQL/PGlite, Chromium 390×844 w motywie jasnym i ciemnym. Sprawdzono OCR na sztucznych zdjęciach i odczyt QR niezależnym dekoderem.
- **Cache:** `zds-v76`.
- **Status:** działające demo lokalne. Vercel w zespole `kno-flow` zwrócił 403 przy tworzeniu projektu i wdrożenia. Potrzebny dostęp do dedykowanego projektu i prywatnego Blob.

## 2026-12-08 · Codex · ZDS-010–013

- **Cel:** prywatna historia pomiarów i notatki po wizytach, z miejscowym OCR.
- **Gałęzie:** `feature/zds-010-pomiary`, `feature/zds-011-ocr-tanita`, `feature/zds-012-notatki-ocr`, `feature/zds-013-dane-rodzica`. PR-y do main mają narastający zakres, w kolejności z handoffu.
- **Zmiany:** kalendarz i wykresy, synchronizacja pomiarów, idempotentne kopiowanie pomiarów z notatek, OCR potwierdzany przez rodzica, redakcja identyfikatorów oraz odseparowanie notatek i ustawień rodzica.
- **Migracje po akceptacji:** najpierw `supabase/migracja-4-pomiary.sql`, następnie `supabase/migracja-5-dane-rodzica.sql`. Migracja 5 wymaga wdrożenia zgodnego klienta wraz z migracją: starszy klient dziecka nie odczyta archiwalnego `prof`.
- **Testy:** testy Node oraz RLS na bazie testowej PostgreSQL/PGlite. Fizyczny iPhone i produkcyjna baza pozostają poza weryfikacją.
- **Cache:** `zds-v74`.
- **Status:** REVIEW.
