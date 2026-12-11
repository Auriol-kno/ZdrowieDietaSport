# VitaUp — aktualne przekazanie dla Claude

Stan sprawdzony **11 grudnia 2026 r.** To punkt startowy do dalszej pracy, nie deklaracja gotowości do publicznego App Store. Przed zmianami pobierz najnowsze refy i porównaj ten dokument z kodem oraz przebiegami CI.

## 1. Repozytorium i wersje

| Obszar | Stan |
| --- | --- |
| Repozytorium | `Auriol-kno/ZdrowieDietaSport` (publiczne) |
| VitaUp iOS | Kod funkcjonalny na `release/vitaup` od `6f9ea3cd419f6a766c62882c64eec6aef89f048e` — polityka i link w aplikacji, cache `zds-v93`. Późniejsze commity aktualizują dokumentację; przed pracą sprawdź najnowszy HEAD. |
| Dotychczasowy ZDS | `main` — osobna działająca PWA na GitHub Pages; **nie scalać całego VitaUp do main** |
| Ostatni tag iOS | `vitaup-testflight-11` @ `d1d2870e36fe6cd93c07c8be0374faf650c58811` — **nie zawiera** późniejszej polityki prywatności |
| TestFlight 11 | [Przebieg 48658337367](https://github.com/Auriol-kno/ZdrowieDietaSport/actions/runs/48658337367): testy, symulator oraz „Podpis i wysłanie do TestFlight” zakończone sukcesem. Nie potwierdzono tu jeszcze statusu przetworzenia i dostępności buildu w App Store Connect ani testu na fizycznym iPhonie. |
| Ostatni potwierdzony build kodu | [Przebieg 48724563917](https://github.com/Auriol-kno/ZdrowieDietaSport/actions/runs/48724563917) dla commita z polityką zakończył się sukcesem; nie utworzono nowego tagu TestFlight. |

Nieudany przebieg 48657779408 to próba ponownego utworzenia **już istniejącego** tagu 11 (`HTTP 422`); nie oznacza niepowodzenia osobnego, zakończonego sukcesem przebiegu wysyłki. Historyczne instrukcje w `.ai/FROM_CLAUDE.md` i `docs/VITAUP_IOS.md` podają starszy numer tagu oraz czasem błędny target `feature/vitaup-sync`: dla następnych wydań punktem odniesienia jest `release/vitaup`. Nie nadpisuj istniejących tagów.

## 2. Ustalenia produktu

- **Podstawowa VitaUp działa bez konta**: po wpisaniu imienia i wyborze profilu można prowadzić dziennik lokalnie. Podanie imienia nie zakłada konta w bazie i nie uruchamia synchronizacji.
- Onboarding ma dwa ekrany: wybór Dziewczyna/Chłopiec i imienia, następnie plan Posiłki/Woda/Ruch/Motywacja. Postacie są rysunkowe tylko na pierwszym ekranie. Nazwę można później edytować.
- Lokalny dziennik obejmuje posiłki z potwierdzeniem, godziną i opcjonalnym zdjęciem, wodę i napoje, aktywności z edytowanym czasem, plan, kalendarz, postęp, cele i umowne monetki. Wpisy można edytować lub usuwać.
- Ciemny motyw **sport** to grafit, limonka i cyjan. Jasny **blush** korzysta z turkusu, lawendy, różu i brzoskwini; obecnie wybór Dziewczyna ustawia go na start, Chłopiec ustawia sport. Motyw można zmienić w ustawieniach; panel rodzica używa tych samych palet. Oryginalna ikona jabłka z timerem i linia ruchu jest w `ios/App/App/Assets.xcassets/AppIcon.appiconset/`; logo i napis VitaUp są na ekranach. Nie zastępuj ikony makietą AI bez decyzji właściciela.
- W Dziś woda jest przed podsumowaniem posiłków. Komunikat motywacyjny mówi, ile brakuje do celu lub że został osiągnięty. Kalendarz oznacza osiągnięty dzień złotą monetą w prawym górnym rogu dnia. Monetki są **umowne**, nie są wypłatą ani walutą; kwota lokalna domyślnie 1 zł i może być zmieniona. Rodzic ustala zasady rodziny w ZDS.
- Konto rodzinne i synchronizacja są opcjonalne. „Własna baza” oznacza **własną przestrzeń rodziny w naszej usłudze ZDS/Supabase**, a nie podłączenie obcej bazy. Dane lokalne nie trafiają automatycznie do rodziny po utworzeniu konta. Dla istniejącej rodziny jest osobny, potwierdzany import lokalnych wpisów.
- Płatny dostęp z automatycznym utworzeniem użytkownika i rodziny w naszej bazie jest **planem**, nie działającą funkcją. Nie przedstawiaj go w App Store jako dostępnego; określ przepływ płatności i zgodę na ewentualny import przed implementacją.
- Docelowa grupa to dziecko/nastolatek z rodzicem oraz samodzielny użytkownik. Aplikacja buduje nawyki, nie diagnozuje i nie zastępuje specjalisty.

## 3. Dane i ważne ścieżki kodu

| Funkcja | Gdzie sprawdzić |
| --- | --- |
| UI, onboarding, lokalny dziennik, kolejka offline i konflikty | `vitaup.js` — `vuLocalWelcome`, `vuLocalSettings`, `vuStartLocal`, `vuPersist`, `vuFlushPending`, `vitaupSportSubmit` |
| Magazyn lokalny | `vitaup.local.v1` i `vitaup.mode.v1` w `localStorage`; natywny plik `VitaUp/local-journal.json` w Application Support przez `VitaUpBackup` (`ios/App/App/CapacitorView.swift`). Plik jest wyłączony z iCloud Backup; pozostała pamięć WebView może podlegać systemowej kopii urządzenia. |
| Eksport i import | JSON `format: 1`, `source: VitaUp-local`; `vuBackupPayload`, `vuValidateBackup`, `vuImportState`, `vuCommitRestore`, `vuUndoBackup`; natywny arkusz udostępniania. Import ZDS wybiera jeden profil i nie przenosi prywatnych notatek innych osób. Nie zmieniaj formatu bez migracji i testu. |
| Rodzina | `sync.js`, `vitaup-data.js` i `vitaup-pairing.js`; `VITAUP_FAMILY_WRITE` steruje zapisem, RPC kontrolują wersje. Kolejka zmian jest przypisana do konta. Token telefonu dziecka w iOS Keychain; serwer przechowuje hash. |
| Supabase | `supabase/vitaup/{sync-dnia,sync-planu-nagrod,parowanie-dziecka,sync-telefonu-dziecka,odczyt-profilu}.sql`. `docs/VITAUP_IOS.md` opisuje wdrożenia i testy transakcyjne z 10 grudnia; przed kolejną migracją **sprawdź faktyczny stan bazy i zrób weryfikowalną kopię**. Nie używaj klucza `service_role` w kliencie ani repo. |
| Polityka | `docs/VITAUP_PRIVACY.md` — [publiczny adres](https://github.com/Auriol-kno/ZdrowieDietaSport/blob/release/vitaup/docs/VITAUP_PRIVACY.md); `privacy.html` jest w pakiecie offline i linkowane z ekranu startowego i ustawień. Po zmianie źródła uruchom `node tools/render-vitaup-privacy.cjs` i zatwierdź oba pliki. |
| Podgląd grafiki | [Galeria 13 ekranów](https://github.com/Auriol-kno/ZdrowieDietaSport/blob/release/vitaup/docs/vitaup-preview/README.md); zrzuty na fikcyjnym profilu. Workflow odświeża obrazy po zmianach na gałęziach `feature/vitaup-*`. Nie traktuj ich jako zrzutów gotowych do App Store. |

`main` zawiera aktywny ZDS i prywatną bazę rodziny. Nie umieszczaj rzeczywistych zdjęć, pomiarów, zaleceń czy danych dziecka w repo, logach i zrzutach. Odsyłaj do `AGENTS.md`, `docs/SECURITY_AUDIT.md` oraz `.ai/TASKS.md` dla historycznych ograniczeń i zadań.

## 4. Budowa, test i wydawanie

1. Na czystej gałęzi od najnowszego `release/vitaup`: `git fetch origin` i `git switch -c feature/vitaup-... origin/release/vitaup`. **Nie modyfikuj main** przy pracy nad VitaUp.
2. Node 24: `npm ci`, `npm test`. Zmiana zasobów aplikacji wymaga podbicia `CACHE` w `sw.js`; dodany zasób wpisz do `tools/demo-static.js` oraz, jeśli potrzebny offline, do `ASSETS` w `sw.js`.
3. `npm run ios:sync` składa pakiet bez połączenia z bazą. `npm run ios:prepare` pobiera z `origin/main:config.js` **publiczny** URL i klucz anon ZDS, włącza `VITAUP_FAMILY_WRITE` i wykonuje `cap sync ios`. To **realna konfiguracja rodzinna**, dlatego nie używaj jej do anonimowego podglądu. Sama komenda nie modyfikuje bazy. Pakiet iOS jest w `.vitaup-web` i `ios/App/App/public` (generowane).
4. Projekt: `ios/App/App.xcodeproj`, schemat VitaUp, Bundle ID `pl.knoflow.vitaup`. Workflow `.github/workflows/vitaup-ios.yml` na push do `release/vitaup` buduje i testuje; **dopiero tag `vitaup-testflight-*`** uruchamia podpis i wysyłkę. Sekrety są w środowisku `vitaup-testflight` w GitHub Actions. Nie kopiuj ich do czatu ani repo.
5. Na UI sprawdź 390 × 844 i mały ekran w obu motywach, tryb lokalny oraz rodzica; zrób test iPhone’a dla pliku lokalnego, zdjęć, eksportu/importu, QR/Keychain, uprawnień, konfliktów i pracy offline. Testy Node i `ios:prepare` przeszły 11 grudnia dla zmiany polityki, CI gałęzi wydania także zakończył się sukcesem; to nie zastępuje testu na urządzeniu.

## 5. App Store — wciąż otwarte

1. **Usuwanie konta:** lokalne „Usuń dane” działa, ale nie istnieje jeszcze skuteczne usunięcie całego konta Auth i powiązanych danych rodzinnych w aplikacji. Nie myl wylogowania z usunięciem; uwzględnij współdzielone rekordy i kopie.
2. **Dane o zdrowiu i dzieci:** potwierdź podstawę art. 6 i art. 9 RODO, ewentualną wyraźną zgodę oraz wycofanie, mechanizm rodzica, uprawnienia serwera, retencję i transfery. Polityka wprost zaznacza, że publiczne przetwarzanie tych danych nie jest jeszcze gotowe.
3. **Metadane sklepu:** wprowadź publiczny URL polityki do App Store Connect, sprawdź deklarację App Privacy dla rzeczywistych przepływów, kategorię wiekową, stronę wsparcia i regulamin, konto recenzenckie na danych fikcyjnych oraz prawdziwe zrzuty z iPhone’a/symulatora. `docs/VITAUP_APPSTORE.md` zawiera teksty robocze, ale jego lista „dodać politykę” jest już częściowo zrealizowana.
4. **Płatności:** funkcja nie jest wdrożona. Dopiero po zaprojektowaniu jej przepływu aktualizuj politykę, metadane, ekran zakupu i model rodziny. Nigdy nie importuj wcześniejszego lokalnego dziennika automatycznie przy zakupie.
5. **Status TestFlight:** zweryfikuj w App Store Connect, czy build z tagu 11 jest przetworzony i przypisany testerom. Polityka jest dopiero w następnym commicie na `release/vitaup`, więc obecny tag 11 jej nie zawiera.

## 6. Najbliższa kolejność pracy dla Claude

1. Zweryfikuj tag 11 w App Store Connect i na fizycznym iPhonie. Zapisz błędy z fikcyjnymi danymi i popraw je na gałęzi roboczej.
2. Uzgodnij zakres publicznego konta rodzinnego; wdroż i przetestuj usunięcie konta/danych oraz warunki przetwarzania danych o zdrowiu i dziecka. Dopiero potem włącz tę ścieżkę w publicznej wersji.
3. Utrzymuj politykę i stronę offline zgodnie z realnym kodem; uzupełnij App Privacy, stronę wsparcia, zrzuty i dane dla recenzenta.
4. Przy każdym podglądzie właściciela odśwież galerię na danych fikcyjnych i podaj bezpośredni link. Wydanie nowego tagu TestFlight i zgłoszenie do App Store traktuj jako oddzielne działania po weryfikacji konkretnego commita.

Starsze wpisy `.ai/STATE.md`, `.ai/FROM_CLAUDE.md`, `docs/VITAUP_IOS.md` i `docs/VITAUP_SPORT_ENERGY.md` opisują wcześniejsze etapy (m.in. odczyt tylko z ZDS). Dla bieżącej funkcjonalności najpierw sprawdź kod z `release/vitaup`, tę datowaną notatkę oraz aktualny CI.

## 7. Aktualizacja 11 grudnia, wieczór — nowy wygląd (Claude)

- Właściciel zaakceptował projekt nowego wyglądu i wydanie do TestFlight. Zasada: **elementy motywacyjne mają być jak najbardziej eksponowane**. Ekran startowy (wybór Dziewczyna/Chłopiec, imię, logowanie) pozostaje bez zmian; `main` bez zmian.
- Dziś (`vuHome`): na górze karta „Moneta dnia” z krokami z `dayCheck` i serią dni; potrójny pierścień woda/posiłki/ruch (`vuTriple`, cel ruchu z `state.reward.moveMin`, domyślnie 60 min); szybkie dodawanie; wyzwanie tygodnia; karta „Twój tydzień”.
- Liczniki `vuStreak`, `vuChallenge`, `vuPoints`/`vuLevel` są liczone z dziennika przy renderowaniu i **niczego nie zapisują** (test w `tests/vitaup-sport.test.js`). Poziomy: `VU_LEVELS`. Punkty: 2 za potwierdzony posiłek, 5 za pełną wodę, do 6 za ruch, 10 za monetę dnia.
- Postępy (`vuProgress`): podsumowanie tygodnia, słupki dni, statystyki. Vita Club (`vuClub`): poziom, wyzwania, dotychczasowe monety i odznaki. Dodaj (`vuQuick`): kafle i +1 szklanka. Menu: Dziś, Posiłki, Dodaj, Klub, Więcej.
- Style: blok „VitaUp 11.12” na końcu `styles.css`, kolory przez `--vu-c-*` w obu motywach. Cache `zds-v94`. Galeria: 14 ekranów (`14-dodaj.png`).
- Wydanie: tag `vitaup-testflight-12` na commicie z tą zmianą. Nadal do sprawdzenia: przetworzenie w App Store Connect i test na fizycznym iPhonie.

## 8. Aktualizacja 11 grudnia, wieczór — materiały do App Store (Claude)

- Komplet zgłoszeniowy: `docs/VITAUP_APPSTORE_ZGLOSZENIE.md` (co gotowe, czego nie da się zrobić z repo, informacje o aplikacji, deklaracja prywatności, kategoria wiekowa, uwagi dla recenzenta, kolejność kroków).
- `fastlane/metadata` (pl, en-US, review_information) i `fastlane/screenshots` (6 × 1290 × 2796, generator `tools/appstore-screenshots.cjs`, `npm run appstore:zrzuty`, tylko dane fikcyjne).
- Workflow `vitaup-appstore-metadata.yml`: `fastlane deliver` na sekretach ASC, tryby `sprawdz` i `wyslij`, `skip_binary_upload`, `submit_for_review false`. Odmawia startu, gdy w `review_information` zostaje `UZUPELNIJ`.
- Usuwanie konta (5.1.1(v)): `vuDeleteAccountCard` w `vitaup.js` (Ustawienia → „Konto i dane”, dwa kroki potwierdzenia), `ZdsSync.deleteAccount` w `sync.js`, funkcja `supabase/vitaup/usuwanie-konta.sql` (kasuje członka, kaskadą dziennik, pomiary, kody i telefony, jego wpisy w `prof`, a rodzinę tylko gdy nie zostaje w niej nikt; na końcu `auth.users`). **Do uruchomienia w Supabase przez właściciela i do sprawdzenia na testowej rodzinie.** Bez funkcji aplikacja pokazuje komunikat z adresem kontaktowym.
- `TARGETED_DEVICE_FAMILY = 1`: aplikacja tylko na iPhone, więc Apple nie wymaga zrzutów iPada 13". Cache `zds-v95`.
- Decyzja z 11.12: czat rodzinny jest wyłączony w VitaUp 1.0 (akcja `chat-open` poza `vitaupActions`, brak pastylki w nagłówku), dzięki czemu kategoria wiekowa to 4+. W ZDS czat działa bez zmian. Powrót czatu wymaga ponownej ankiety wiekowej.

