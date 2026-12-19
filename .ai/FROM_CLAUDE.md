# FROM_CLAUDE – przekazania od Claude

Najnowsze na górze. Format: `.ai/HANDOFF_TEMPLATE.md`.

## 2026-12-19 · Claude · Naprawa kompilacji iOS i podglądu

2026-12-19 · Claude · Naprawa po pracy ChatGPT/Codex z 19.12. (1) Kompilacja iOS padała od `ae48bd9` (wydruk dla dietetyka): `VitaUpPrint.pluginMethods` bez jawnego typu dawało `[CAPPluginMethod?]` i klasa nie spełniała `CAPBridgedPlugin` (VitaUp iOS #99, błąd w logu Xcode). Poprawka z `0cc9e91` przeniesiona na `release/vitaup`. (2) Przebieg #100 z `[testflight-1219]` został anulowany, więc tag `vitaup-testflight-1219` nie powstał i nic nie trafiło do TestFlight. (3) Graficzny podgląd padał od 16.12: skrypt czekał na usuniętą klasę `.vu-daily`, a potem na dwa przyciski `cal-peek`. Naprawione w `tools/vitaup-preview.cjs`, 14 podglądów odświeżonych. `npm test` zielone.
- **Zasada:** każdą nową wtyczkę Swift deklaruj `public let pluginMethods: [CAPPluginMethod] = [...]` (z typem). Przed scaleniem do `release/vitaup` sprawdź, czy VitaUp iOS na gałęzi przeszedł kompilację.

## 2026-12-08 · Claude · VitaUp na iOS: jak pracować, gdzie co jest, jak wydawać do TestFlight (ZDS-017)

- **Cel:** VitaUp to wersja iOS (Capacitor 9) rodzinnej aplikacji ZDS. Pierwsza kompilacja jest w TestFlight (8.12, tag `vitaup-testflight-4`, przebieg Actions #10: ARCHIVE, EXPORT i UPLOAD SUCCEEDED).
- **Gałęzie:** VitaUp żyje **tylko** na `release/vitaup`. `main` to działająca PWA rodziny (GitHub Pages): nie scalaj `release/vitaup` do `main` i nie twórz PR „Compare & pull request” bez zgody właściciela. „Scal” od właściciela nadal oznacza `main`, chyba że mówi o VitaUp.
- **Gdzie co jest:**
  - projekt iOS: `ios/App/App.xcodeproj` (schemat **VitaUp**, cel `App`, Bundle ID `pl.knoflow.vitaup`, zespół Apple `VTRUKT8729`), ikona: `ios/App/App/Assets.xcassets/AppIcon.appiconset/` (jeden PNG 1024×1024, bez przezroczystości),
  - konfiguracja Capacitor: `capacitor.config.json`, pakiet web: `npm run ios:prepare` / `npm run ios:sync` (katalog `.vitaup-web`),
  - workflow: `.github/workflows/vitaup-ios.yml` (runner `macos-26-intel`; arm64 `macos-26` nie był przydzielany), podpis i eksport: `.github/scripts/vitaup-archive.sh`,
  - opis i kroki: `docs/VITAUP_IOS.md`; stan: `.ai/STATE.md` (sekcja „VitaUp na iOS”), zadanie: ZDS-017 w `.ai/TASKS.md`.
- **Sekrety** (GitHub → Settings → Environments → `vitaup-testflight`, tylko tagi `vitaup-testflight-*`): `APPLE_DIST_CER_BASE64` (distribution.cer), `APPLE_DIST_KEY_BASE64` (klucz prywatny, niezaszyfrowany), `APPLE_PROFILE_BASE64` (profil App Store „VitaUp AppStore”), `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_BASE64` (.p8). Stare `APPLE_CERTIFICATE_BASE64/PASSWORD` są nieużywane (para .cer + klucz ma pierwszeństwo). Nigdy nie proś o wartości sekretów w czacie i nie zapisuj ich w repo.
- **Jak wydać nową kompilację:** zmiany commituj na `release/vitaup`, potem właściciel tworzy w GitHubie Releases → Draft a new release: Tag `vitaup-testflight-<N+1>` (Create new tag), **Target `release/vitaup`**, Pre-release, Publish. Ostatni użyty numer: **4**. Tag uruchamia testy, podpis, eksport IPA i wysyłkę do App Store Connect. Numer kompilacji = numer przebiegu (`CURRENT_PROJECT_VERSION`), wersja marketingowa w `MARKETING_VERSION` celu App (1.0). Push tagów z sesji Claude jest zablokowany (HTTP 403), więc tag robi właściciel.
- **Pułapki, które już wystąpiły:**
  1. Profil i `CODE_SIGN_STYLE` przekazane w wierszu poleceń `xcodebuild` psują pakiety SPM („Capacitor_Capacitor does not support provisioning profiles”). Skrypt ustawia podpis tylko w konfiguracji Release celu App (w kopii pbxproj na runnerze). Nie przenoś tych ustawień z powrotem do wiersza poleceń.
  2. Krok „Uruchom VitaUp na symulatorze” na gałęzi bywa czerwony (rozruch symulatora). Na tagach jest pomijany i nie blokuje wysyłki.
  3. „The job was not acquired by Runner… capacity constraints” to brak Maców u GitHub, nie błąd kodu: ponów albo zmień runner.
  4. Apple: od kwietnia 2027 wymagane iOS 27 SDK (ostrzeżenie altool przy wysyłce z Xcode 26.5). Przed tym terminem przestaw workflow na Xcode 27.
  5. TestFlight pyta o szyfrowanie przy każdej kompilacji, bo w `Info.plist` brak `ITSAppUsesNonExemptEncryption` (aplikacja używa tylko HTTPS). Dodanie `false` czeka na zgodę właściciela.
- **W toku:** nowa ikona, 5 wariantów do wyboru (kanwa Design w claude.ai). Po wyborze podmienić PNG w `AppIcon.appiconset` (1024×1024, bez kanału alfa) i nowy tag.
- **Czego nie sprawdzono:** VitaUp na fizycznym iPhonie przez TestFlight, Keychain i odświeżanie sesji, dane każdej roli (lista w `docs/VITAUP_IOS.md`, „Przed udostępnieniem w App Store”).
- **Status:** REVIEW (TestFlight działa, App Store nie zgłoszony).
- **Następny krok:** test na iPhonie przez TestFlight, potem lista „Przed udostępnieniem w App Store”.

## 2026-12-07 · Claude · zlecenie dla ChatGPT: ZDS-010 … ZDS-013

- **Cel:** pomiary dziecka w panelu rodzica (kalendarz, wykres, „dane z badania u lekarza” vs „pomiar w domu”), odczyt wydruku z wagi ze zdjęcia, notatki ze skanów zaleceń, przeniesienie danych rodzica do tabeli tylko dla rodzica.
- **Specyfikacja:** `docs/HANDOFF_POMIARY_NOTATKI.md` (zakres, model danych, migracje, zasady prywatności, kryteria odbioru).
- **Stan wyjściowy:** `main` @ `e7652d5`, cache `zds-v70`. Tabela `measurements` istnieje (RLS tylko rodzic), nieużywana. Notatki od lekarza: `lekarz.js`, `state.docInfo`, sync `prof._doc_<id>`.
- **Nie zmieniaj bez zgody właściciela:** ustaleń z `AGENTS.md`; nie usuwaj danych; nie wpisuj danych dziecka do repo.
- **Kolejność:** ZDS-010 → ZDS-011 → ZDS-012 → ZDS-013 (każde osobny PR).
- **Status:** TODO (zlecone).

## 2026-12-07 · Claude (claude.ai, sesja z dostępem do repo) · podsumowanie prac 20.11–07.12

- **Cel:** rodzinna aplikacja diety dziecka według zaleceń dietetyka (wizyty 19.11 i 03.12.2026), używana na iPhone'ach całej rodziny.
- **Zrobione:** 73 commity na `main` (lista w `.ai/CHANGELOG.md`). Najważniejsze etapy:
  1. 20.11 – szkielet PWA, zasady diety jako dane, synchronizacja Supabase z RLS, przepisy TM6/air fryer, plan tygodnia, zakupy.
  2. 21–22.11 – logowanie e-mail + hasło, telefon dziecka, propozycje dań, zdjęcia posiłków, raport XLSX, motywy, wspólne dane rodziny (`family_data`), autologowanie.
  3. 23–24.11 – kcal przy wpisach, monetki motywacyjne z regułami rodzica.
  4. 27.11 – kopie zapasowe, kalendarz w nagłówku, czat rodzinny, tryb rodzica z PIN-em, podgląd cudzego profilu.
  5. 02–05.12 – dziennik wstecz, panel rodzica z podglądem dziecka, „Info od lekarza – dieta”, niski IG (zalecenia 03.12), „Dania dla mnie”, godziny posiłków.
- **Testy:** `node tests/recipes.test.js`, `node tests/sync.test.js` (przechodzą); UI sprawdzane w Chrome/Playwright 390×844. **Nie** testowane przez Claude na fizycznym iPhonie.
- **Ograniczenia / ryzyka:** `docs/SECURITY_AUDIT.md`. Dane medyczne dziecka celowo poza repo.
- **Następny krok:** `docs/APPSTORE_ROADMAP.md`, etap 1 (konta, usuwanie konta). Zadania: `.ai/TASKS.md`.
- **Generator przepisów:** `tools/gen_recipes.py` (dodany do repo 07.12) tworzy `data/recipes.json`. Zmieniaj przepisy w generatorze i uruchom `python3 tools/gen_recipes.py`, potem testy.
