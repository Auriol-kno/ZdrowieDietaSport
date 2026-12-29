# CHANGELOG – historia budowy

Wygenerowane z historii git (`git log`), pogrupowane według dni. Nowe wpisy dopisuj na górze sekcji „Bieżące”, z datą, wykonawcą i commitem.

## Bieżące

### 29.12.2026 · TestFlight 1243, karta App Store 1.5

- Opisy, nowości i uwagi dla recenzenta uzupełnione o plan na jutro, kolory, odzyskiwanie hasła i kopię danych. Zrzut profilu rodzica z nowym wyglądem, składany z trzech uruchomień symulatora (bez smug).
- Kropka przy „Kolor” ma kolor Limonki w profilu bez konta. Cache `zds-v144`.

### 29.12.2026 · TestFlight 1242

- Link do profilu dorosłego: „Mój profil” w kolorze akcentu (widok dziecka, panel rodzica, dolny pasek panelu). W drugą stronę „Profil: imię”, także w Swift.
- „Kolor aplikacji” ma też tryb Jasny/Ciemny (`vuModeChips`), także w panelu rodzica. U dorosłych zastępuje osobną sekcję „Wygląd”, dziecko ma ją bez zmian.
- Usunięty przełącznik „Ekrany w Swift”: „Dziś” i „Posiłki” dorosłego na iPhonie są zawsze w Swift. Cache `zds-v143`.

### 29.12.2026 · TestFlight 1241

- Szary pas na środku ekranu przy przewijaniu (od 1240): tło pod zegarem było elementem `#view` i na iPhonie odklejało się od góry. Teraz należy do `body`; usunięta stara reguła `.vu-own::before`, która je wyłączała.
- Planowanie jutra: przyszłe dni w pasku tygodnia (przerywana ramka) otwierają plan posiłków, pod paskiem podpowiedź `vuPlanHint` lub stan planu, w planie przycisk „Zaplanuj następny dzień”. To samo w Swift (`planHint`, `WeekDay.next/plan`).
- Plan: daty bez nazwy dnia także dla „środa”, wyższe wiersze dań, kalorie w jednej linii.
- Test symulatora przewija plan posiłków. Cache `zds-v142`.

### 29.12.2026 · TestFlight 1240

- Naprawiony pusty ekran „Więcej”: druga funkcja `vuMore` (lista profili na telefonie, od 1238) zastępowała pierwszą. Teraz `vuLocalMore`, a `tests/globalne-nazwy.test.js` pilnuje, żeby nazwy globalne się nie powtarzały.
- Cały ekran: `CapacitorView().ignoresSafeArea()`, odstępy w CSS z `safe-area-inset-*`, bez białych pasów u góry i na dole. Zegar i bateria dopasowane do motywu (`VitaUpNative.theme`, `vuNatTheme`).
- Dolny pasek przylega do krawędzi, ten sam w WWW i Swift: wysokość 56, pigułka 56×32, te same ikony i podpisy.
- Panel rodzica i ustawienia: jeden odstęp 12, promień kart 24, przyciski 52, sekcje bez białego wnętrza, nowy przycisk powrotu i PL/EN.
- „Kopia danych” w jednym miejscu: zapis i wczytanie razem (`vuBackupSet`, `vuCopySave`, `vuCopyRows`). Pliku z „Pobierz kopię” wcześniej nie dało się nigdzie wczytać. Wczytanie dodaje tylko puste dni dziennika, z wyborem profilu. Zapis na iPhonie przez `VitaUpBackup.export`.
- Cache `zds-v141`.

### 29.12.2026 · TestFlight 1239
- „Nie pamiętam hasła”: e-mail → kod z wiadomości → nowe hasło i od razu zalogowanie. Potwierdzenie nowego konta także kodem, z przyciskiem „Wyślij nowy kod”. Wymaga własnego SMTP i `{{ .Token }}` w szablonach Supabase (krok właściciela).
- „Wyloguj się” na górze ustawień i panelu rodzica (tam wcześniej go nie było) oraz na końcu „Więcej”, z pytaniem o potwierdzenie. W profilu bez konta „Wyloguj się lub zmień profil”.
- Błędy Supabase zachowują kod (`unwrap`), więc komunikaty są konkretne. Cache `zds-v140`.

### 29.12.2026 · TestFlight 1238
- Błąd krytyczny: bez zapisanej sesji (nowa instalacja, wylogowanie) iOS zwracał z Keychain `undefined`, odczyt `.value` rzucał TypeError i logowanie ani rejestracja nie wychodziły z telefonu, a aplikacja pisała „brak internetu”. Naprawione w `authOptions` i w `VitaUpKeychain.get`; atrapa w teście zachowuje się teraz jak iOS.
- Ten sam błąd występował przy każdym starcie telefonu rodzica (sprawdzenie klucza dziecka), więc konto łączyło się dopiero po 2 s z ekranem ponownego łączenia.
- Komunikat o sieci tylko przy prawdziwym błędzie sieci. Gdy sieć nie przepuszcza do serwera, aplikacja radzi wyłączyć Wi-Fi (`reachable`).
- Test na symulatorze loguje się błędnym hasłem na prawdziwym serwerze (bez zakładania kont). Cache `zds-v139`.

### 29.12.2026 · TestFlight 1237
- Ekran startowy: góra bez zmian, a pod wyborem profilu zawsze „Utwórz konto” i „Zaloguj się na inne konto” (decyzja właściciela). Rejestracja ma ten sam wygląd co logowanie i pole „Twoje imię”. W ustawieniach profilu bez konta na górze: „Utwórz konto”, „Zaloguj się na konto”, „Zmień lub dodaj profil”.
- Błąd: nowe imię na ekranie startowym otwierało stary profil z telefonu. Teraz zakłada osobny profil, a poprzedni zostaje na liście „Na tym telefonie” ze wszystkimi wpisami, snem i kolorami (`vuLocalSwap`, klucz `vitaup.local.more.v1`, do 6 profili).
- Odświeżenie ekranu startowego nie kasuje wpisywanego tekstu (`vuGatePaint`). Rejestracja zajętym adresem mówi, że konto już istnieje, zamiast odsyłać do skrzynki.
- Błąd: przy zapamiętanym koncie i słabym internecie ekran startowy blokował wszystkie przyciski na 25–40 s, więc nie dało się założyć ani konta, ani profilu. Teraz jest gotowy po 3 s, a łączenie trwa w tle i ustępuje, gdy ktoś zacznie coś innego (`vuLoadCancel`). Logowanie na inne konto ma własnego klienta i przy niepowodzeniu przywraca zapamiętaną sesję (`otherAccount`).
- „Spróbuj połączyć ponownie” → „Połącz ponownie” (decyzja właściciela).
- Cache `zds-v138`.

### 29.12.2026 · TestFlight 1236
- Ślimak w wersji web (profil bez konta, dziecko): tor pod palcem liczony z miejsca dotknięcia, a nie z kliknięcia linii SVG. Powiększanie jak w Swift: dotknięcie wybiera, drugie otwiera dział, przytrzymanie 0,3 s i przesuwanie powiększa kolejne tory, zwykłe przesunięcie przewija ekran. Pusty wybrany tor dostaje odcień swojego koloru (`vuArcSizes`, `vuArcBind`).
- „Kolor aplikacji” działa w profilu bez konta: Limonka (domyślna), Grafit, Błękit, Popielaty róż zmieniają tło, nagłówek i przyciski. Wybór także w Ustawieniach. Wcześniej paleta włączała się tylko w profilu dorosłego z kontem rodziny (`vuTintNow`).
- Pasek „za ile następny posiłek” na każdym koncie nad ślimakiem (web i Swift), dotknięcie otwiera Posiłki, odświeżanie co 30 s także na kontach rodziny (`vuNextBar`, `vuNextTick`).
- `tools/ios-dotyk`: test dotyku w prawdziwej aplikacji na symulatorze (XCUITest), uruchamiany z podglądem Swift.
- Cache `zds-v137`.

### 28.12.2026 · TestFlight 1235
- Ślimak (web i Swift): pierwsze dotknięcie powiększa część, drugie dotknięcie tej samej części otwiera jej dział. Przycisk „Otwórz” zostaje.
- Trening: dotknięcie dnia w planie dodaje jednorazową aktywność (rodzaj, godzina, minuty), także do 4 tygodni naprzód; opuszczona jednorazowa nie przerywa serii.
- Rozwój od nowa w jednym oknie: samopoczucie, potrzeba, jeden krok, wieczorem „Jak poszło?”. „Moja droga” pokazuje, co służy. Kierunek jest nieobowiązkowy. Dane tylko na telefonie.
- Angielski w całej aplikacji: moduły dorosłego, 1000 kart MOTIVA (`data/motiva.en.json`), Swift i prośby o uprawnienia. Stały audyt: `tools/vitaup-en-audit.cjs`. Dorośli z angielskim interfejsem mają teraz poziomy zamiast monet i Klubu.
- Karta App Store 1.5: nowe opisy, nowości, uwagi dla recenzenta, polityka prywatności i 10 zrzutów PL/EN. Ekran rodzica pochodzi z symulatora (`docs/sklep`), dane są fikcyjne (`tools/sklep-dane.js`). Nic nie wysłano do App Store Connect. Cache `zds-v136`.

### 28.12.2026 · TestFlight 1234
- Ślimak (web i Swift): dotknięcie lub przytrzymanie tylko wybiera i powiększa część, sekcję otwiera przycisk „Otwórz” w nagłówku nad ślimakiem. Puszczenie palca niczego nie uruchamia.
- „Kolory ślimaka” tylko w Ustawieniach, zaraz pod „Dźwięki i przypomnienia”.

### 28.12.2026 · TestFlight 1233
- Swift: przewijanie działa, gdy palec leży na ślimaku. Gest SwiftUI (przytrzymanie z przeciąganiem) zastąpiły rozpoznawacze UIKit (`RingTouch`); powiększanie torów po przytrzymaniu 0,35 s.
- „Kolory ślimaka” (Więcej i Ustawienia): kolor każdej części z palety albo własny, osobno dla profilu, tylko na tym telefonie (`vitaup.rings.v1.<profil>`), także w Swift.
- Koło „+” i koło aktywności: środki ikon na jednym okręgu, środek w środku.
- Pasek dni: strzałki i przesunięcie palcem do poprzedniego tygodnia, w przód najdalej do bieżącego.

### 28.12.2026 · TestFlight 1232
- Posiłki (dziecko i rodzic, także Swift): kolorowy plus dodaje danie, widelec i nóż otwierają edycję.
- Wpis razem z dzieckiem: przełącznik „Razem: imię” w posiłku i ruchu rodzica. Wpis dopisuje się do dnia dziecka (bez nadpisywania i bez podwójnych dań), oba dni idą do kolejki synchronizacji. `vuPersist(before, members)`.
- „Usuń z koła” usuwa własną aktywność z wybieraka; zapisane wpisy zostają.
- Swift: logo w nagłówku, powiększanie torów i przycisków jak w Docku, obracanie wskazówek zegara treningu palcem.
- Długie nazwy w kole zmniejszają czcionkę (`vuFit`).

- 2026-12-27 · Claude · VitaUp 1.5, wydanie TestFlight 1231, cache `zds-v132`. Poprawki po teście na iPhonie. (1) Koło aktywności nie blokuje już przewijania: dzieliło nazwę stylu `.vu-dial` z tarczą snu, która ma `touch-action:none`; teraz `.vu-act-dial`, a palec na liczbie minut też przewija. (2) Zapis w „Ruch” i „Zapisz posiłek” jest przyklejony nad dolnym paskiem, ekrany są zwarte, pole godziny nie wychodzi poza kartę. (3) W Swift wejście do dziennika dziecka jest małe, w prawym górnym rogu i w limonkowym kolorze; „Zwykła wersja” zostaje tylko w „Więcej”. (4) `tools/vitaup-plynnosc-preview.cjs` sprawdza przewijanie palcem i widoczność zapisu na dwóch rozmiarach. Właściciel potwierdził na iPhonie, że dźwięki działają.

- 2026-12-27 · Claude · VitaUp 1.5, wydanie TestFlight 1230, cache `zds-v131`. Po teście właściciela na iPhonie (Swift działa wyraźnie lepiej): (1) „Mój dzień” i „Posiłki” w Swift są domyślne w osobistym profilu rodzica, wyłącznik w „Więcej” (`vitaup.swift.v1`), otwieranie i zamykanie pilnuje `vuNatSync`. (2) W dniu bez treningu nie ma dużej karty z odległym terminem; pod kręgami jest zdanie „Dziś dzień bez treningu” i następny termin (`vuTrRest`). (3) Godzina treningu: zegar z wybierakiem w Swift (`pickTime`), w przeglądarce pole godziny; bez gotowych przycisków. (4) Budzik 15 minut przed treningiem i budzik poranny przez AlarmKit (iOS 26+, dzwoni w trybie cichym), na starszych iOS zwykłe powiadomienie. (5) Dźwięki i głos trenera gra część natywna (`Speaker`), bo WebAudio milkło w trybie cichym i po przerwaniu; sygnał pory posiłku nadal szanuje tryb cichy. Powiadomienia pokazują się też przy otwartej aplikacji. (6) Nowy układ zakładki Posiłki także w wersji zwykłej i u dziecka. Bez zmian w bazie. Do sprawdzenia na iPhonie: budzik, dźwięki, powiadomienia.

- 2026-12-27 · Claude · VitaUp 1.5, wydanie TestFlight 1229, cache `zds-v130`. (1) Płynność (`plynnosc.js`): przy odświeżeniu tego samego ekranu podmieniane są tylko zmienione elementy (`vuPaint`/`vuMorph`), kręgi dopływają, krótkie przejście między ekranami, stan wciśnięcia i wibracje na iPhonie (wtyczka `VitaUpNative.buzz`; `navigator.vibrate` tam nie działa), bez rozmytych teł w jasnym motywie, szybsza arytmetyka dat (`dayAfter`, `vuTrWd`) i poziomy liczone raz na odświeżenie. (2) Próba: „Mój dzień” w SwiftUI (`ios/App/App/VitaUpNative.swift`), otwierany w „Więcej” tylko na iPhonie i tylko w osobistym profilu rodzica. Swift dostaje gotowy opis ekranu (`vuNatDay`) i odsyła numer akcji, więc zasady i dane zostają w JS. Podgląd na fikcyjnych danych: `-VitaUpDayPreview jasny|ciemny|plus` (tylko Debug), zrzuty robi `vitaup-natywny-podglad.yml`. Stały test podmiany: `node tools/vitaup-plynnosc-preview.cjs` po `npm run build`. Bez zmian w bazie. Do sprawdzenia na iPhonie: wibracje, płynność, otwieranie i zamykanie ekranu Swift.

- 2026-12-26 · Claude · VitaUp 1.5, wydanie TestFlight 1228, cache `zds-v129`. Rozwój w osobistym profilu rodzica (`kierunek.js`, tylko polski interfejs). Jeden kierunek na 9 tygodni (6 kierunków, przeszkoda, plan „jeśli, to” z edycją), rano trzy myśli z MOTIVY (bez kart pominiętych i bez wydłużonych wariantów), w dzień jeden krok, wieczorem odpowiedź (bez zaznaczenia z góry; „nie dziś” też zamyka krąg), od niedzieli do wtorku podsumowanie z jedną decyzją, mapa 63 dni, list do siebie, historia kierunków. Piąty krąg w „Twój dzień”; wagi 30/20/15/20/15 dopiero od dnia startu kierunku, starsze dni bez zmian. Karta MOTIVA znika z „Mój dzień”, gdy trwa kierunek (moduł zostaje w „Więcej”). Przypomnienia 7:00 i 20:30 (`vuRem().grow`), bez treści planu na ekranie blokady. Dane tylko na telefonie: `vitaup.kier.v1.<id>`. Bez zmian w bazie i u dziecka. Do sprawdzenia na iPhonie: powiadomienia.

- 2026-12-26 · Claude · VitaUp 1.5, wydanie TestFlight 1227, cache `zds-v128`. Nowy moduł `rozwoj.js`. (1) „Mam już konto” najpierw łączy z zapamiętanym kontem (`vitaup-connect`), a formularz logowania pokazuje na pierwszym ekranie dopiero, gdy konta nie ma; przy braku sieci ponowienie stoi w tym samym miejscu. (2) Oba plusy mają tę samą listę: posiłek, ruch, woda, oddech, sen, a szóste miejsce to trening (rodzic) albo skaner (dziecko). (3) „Nie chce mi się”: powody, zdania i najmniejszy krok, osobno dla rodzica i dziecka; `tr-free` uruchamia sesję poza planem. (4) Ruch wybierany na tarczy, własne aktywności na telefonie (`vitaup.acts.v1.<id>`). (5) Osobisty profil rodzica po polsku: dobre słowo i 10 poziomów (do 104 tygodni) zamiast monet i Klubu; liczone z dziennika, na telefonie tylko ostatnio obejrzany poziom (`vitaup.level.v1.<id>`). Angielski interfejs rodzica zostaje przy monetach. (6) Pasek panelu rodzica z „Mój dzień”, prostsze nazwy ekranów, napisy bez skrótu ZDS, zapis minutnika jako ruchu. Bez zmian w bazie. Do sprawdzenia na iPhonie.

- 2026-12-26 · Claude · Gałąź `feature/vitaup-intuicja-1226` (niescalona): „Spróbuj połączyć ponownie” stoi na ekranie startowym i na ekranie logowania w miejscu „Masz już konto?”, z informacją, że konto jest zapamiętane; dotknięcie kółka z liczbą szklanek dodaje szklankę; czytelny podpis ilości wody. Cache `zds-v127`.

- 2026-12-26 · Claude · Osobisty profil rodzica: moduły Trening i MOTIVA, własne kolory. (1) `motiva.js` + `data/motiva.json`: pełna MOTIVA 1.0 (1000 kart, 20 kategorii, 6 ćwiczeń, 6 programów, tryby, tryb skupienia, ulubione, własne myśli, historia, eksport), do tego import kopii `motiva-kopia.json` bez nadpisywania danych i jedno przypomnienie dziennie. (2) `trening.js`: plan ruchu (siłownia, bieganie, rower, trenażer i inne) z dniami i godziną, sesja na żywo z głosem trenera, „Tylko 10 min”, przełożenie, seria sesji (kończą ją dopiero dwie opuszczone z rzędu), cel startowy z odliczaniem. Wykonana sesja to zwykła aktywność w dzienniku. (3) Powiadomienia: `VitaUpAlarm.setPlan/cancelPlan` (jednorazowe, najwyżej 50, 14 dni do przodu); woda opcjonalnie o 10, 13 i 17. (4) Grafit i pomarańcz zamiast limonki (`body.vu-own`), skrót „Mój dzień” z widoku dziecka, opcja startu na własnym dniu. Cache `zds-v126`. Testy: `tests/vitaup-motiva-trening.test.js`, `tools/vitaup-motiva-preview.cjs`. Niesprawdzone na iPhonie: głos, powiadomienia, zachowanie muzyki w tle.

- 2026-12-20 · Claude · Mój sen: biblioteka „Ciekawostki o śnie” (36 pytań w 6 tematach, warstwy „W skrócie” i „Chcę wiedzieć więcej”, źródła i grupa badań przy każdej odpowiedzi; treść w `sen-wiedza.js`), wyszukiwarka odporna na polskie znaki i odmianę, tematy, rozwijanie w miejscu bez skakania listy; karta „Podróż przez noc” (przykładowy hipnogram, opisy N1/N2/N3/REM, porównanie początku i końca nocy, wyłącznik animacji, prefers-reduced-motion); „Wycisz się” – 4 ćwiczenia z Zacznij/Pauza/Zakończ, dźwięk domyślnie wyłączony, wygaszanie ekranu, bez punktów; „Wieczór” (ćwiczenie dnia) i „Poranek” (nocne pobudki, „Czy coś wczoraj pomogło?”, myśl zostawiona na dziś); panel rodzica: „Sen – obserwacje z kilku nocy” z liczbą wpisów (min. 3, bez przyczyn). Dane lokalne per profil w `vitaup.sleep.v1` (`morning`, `tomorrow`), stare wpisy zgodne. Cache `zds-v125`. Test `tests/vitaup-sen.test.js`, podgląd `tools/vitaup-sen-preview.cjs` → `docs/vitaup-preview/sen-*.png`. Gałąź `feature/vitaup-sen-ciekawostki-1220`, czeka na akceptację podglądu.

- 2026-12-19 · Claude · VitaUp 1.4: Apple odrzucił kompilację 1.3 z tagu `vitaup-testflight-1219` (90062/90186: wersja 1.3 już zatwierdzona, pociąg zamknięty). `MARKETING_VERSION = 1.4`, nowe notatki wydania PL/EN. Wydanie TestFlight 1220.

- 2026-12-19 · Claude · Naprawa po pracy ChatGPT/Codex z 19.12. (1) Kompilacja iOS padała od `ae48bd9` (wydruk dla dietetyka): `VitaUpPrint.pluginMethods` bez jawnego typu dawało `[CAPPluginMethod?]` i klasa nie spełniała `CAPBridgedPlugin` (VitaUp iOS #99, błąd w logu Xcode). Poprawka z `0cc9e91` przeniesiona na `release/vitaup`. (2) Przebieg #100 z `[testflight-1219]` został anulowany, więc tag `vitaup-testflight-1219` nie powstał i nic nie trafiło do TestFlight. (3) Graficzny podgląd padał od 16.12: skrypt czekał na usuniętą klasę `.vu-daily`, a potem na dwa przyciski `cal-peek`. Naprawione w `tools/vitaup-preview.cjs`, 14 podglądów odświeżonych. `npm test` zielone.

- 2026-12-19 · ZDS-031 · W statystykach panelu rodzica dodano dwujęzyczny wydruk A4 za wybrany okres: dania i kcal w jednym wierszu, woda, napoje, aktywności i dzienne sumy. Braki oznaczono kreską, a niepełne sumy opisano. Cache zds-v123. Chromium: 14 dni na 3 stronach dla danych testowych. Do sprawdzenia AirPrint na iPhonie.

- 2026-12-16 · VitaUp 1.3 · zds-v122 · Codex. Rozwijane ustawienia, dźwięki i przypomnienia pod zębatką. Dodano tests/vitaup-settings.cjs.

- 2026-12-16 · VitaUp 1.3 · zds-v121 · Codex. Zamknięcie poza okręgiem, lista podpowiedzi pod formularzem, układ snu, licznika, filtrów ruchu i panelu rodzica. Testy mobilne tests/vitaup-layout.cjs.

- 2026-12-16 · VitaUp 1.3 · zds-v120 · Codex. Mój dzień rodzica, osobne monety i plan, tłumaczenia EN. Test mobilny tests/vitaup-parent.cjs.

- 2026-12-15 · VitaUp 1.3 (zds-v119) · Codex. Panel rodzica, dziennik dziecka z historią, karta osobista z wyborem koloru, ochrona kolejki ZDS. Testy mobilne na danych przykładowych w tests/vitaup-parent.cjs.

- 2026-12-15 · VitaUp 1.2 (cache `zds-v118`): podbita wersja, bo App Store zamyka „pociąg” 1.1 po zgłoszeniu do recenzji (błędy 90186 i 90062 przy wysyłce kompilacji 89.1). Notatki wydania 1.2 po polsku i angielsku. Nowy `docs/VITAUP_STAN_APLIKACJI.md` z pełną listą funkcji i pułapek dla agentów.
- 2026-12-15 · VitaUp (cache `zds-v117`): ustawienia dźwięków mają własny ekran „Dźwięki i przypomnienia” (`vuAlerts`) — wejście z „Więcej” i z ekranu Posiłki, z podpisem, czy przypomnienie o porze posiłku jest włączone. Wcześniej karta wisiała na dole listy posiłków i trudno ją było znaleźć. Na jednym ekranie: włącznik i dźwięk przypomnienia o posiłku oraz sygnał licznika.
- 2026-12-14 · VitaUp (wydanie TestFlight 28, cache `zds-v116`): szukanie w bazie potraw znowu filtruje listę (`[hidden]` przegrywało z `display:flex` na przyciskach), a w „Daniach dla mnie” wróciła prośba o danie — akcje `k-want`, `k-wd`, `k-wm`, `k-want-cancel`, `k-want-open`, `k-want-add`, `k-want-later` były obcinane przez filtr VitaUp, więc dziecko widziało samą kartę bez przycisków; karta prośby dostała wygląd VitaUp.
- 2026-12-14 · VitaUp (cache `zds-v115`): kapsel „pora posiłku” przeniesiony nad kartę „Twój dzień” i przemalowany na limonkę (zwinięty i rozwinięty), iksik zamykający w całości wewnątrz koła; wszystkie iksiki (plan, baza potraw, dania w formularzu, aktywności, napoje) rysowane ikoną zamiast znaku „×”, więc są wyśrodkowane.
- 2026-12-14 · VitaUp 1.1 (wydanie TestFlight 25, cache `zds-v114`): przypomnienie o porze posiłku — domyślnie włączone, sygnał dźwiękowy wybierany osobno od sygnału licznika, wyłącznik i wybór dźwięku w karcie na ekranie Posiłki (`vuMealAlertCard`), pilnowanie zegara co 30 s przy otwartej aplikacji (`vuMealCheck`) i powiadomienia iOS o porach posiłków przez wtyczkę `VitaUpAlarm.setMeals` (ciche, gdy wybrano „Bez dźwięku”). Karta App Store mówi wprost, że to motywacyjna aplikacja do budowania zdrowych nawyków: nowy podtytuł, tekst promocyjny, pierwsze zdanie opisu, słowa kluczowe i ósmy zrzut z planem posiłków (PL i EN).
- 2026-12-13 · VitaUp 1.1 poprawki po teście na iPhonie (wydanie TestFlight 24, cache `zds-v113`): podpowiedzi dań rysowane pod polem zamiast w pasku klawiatury (iOS chowa `<datalist>`), wybór dania otwiera się w karcie posiłku i przewija się do niego, rodzic planuje posiłki w zakładce Plan na dziś, jutro, pojutrze i dowolny dzień z kalendarza, rodzic znowu może dodawać i edytować pomiary (odblokowane akcje `measure-*` i formularz pomiaru), baza potraw dostępna też na ekranie planu, nowy przycisk „Zaproponuj na jutro” przy każdym posiłku w zakładce Posiłki.
- 2026-12-13 · VitaUp 1.1 (wydanie TestFlight 23, cache `zds-v112`): „Nie wylogowuj mnie na tym telefonie” i koniec wylogowań przy słabej sieci; licznik z zatrzymaniem, dźwiękiem z ustawień i ekranem bez wygaszania; okrągły przycisk „+ Dodaj posiłek” przy porze posiłku (10 min przed i po); kilka dań w jednym posiłku z podpowiedziami; plan na dziś i dwa dni do przodu z wyborem dania z bazy, propozycjami dziecka i edytowalną bazą potraw rodzica; budzik w panelu snu; raport z wyborem zakresu dat; rozliczenie nagrody w dowolnej kwocie; panel rodzica w nowym wyglądzie. Gałąź `feat/vitaup-1-1` od `release/vitaup`, bez zmian w `main`. Funkcje `vitaup_delete_account` i `vitaup_write_recipes` uruchomione w Supabase 13.12. Wydanie: scalenie `a8387a4`, tag `vitaup-testflight-23`, wysyłka do App Store Connect zakończona powodzeniem.
- 2026-12-13 · Claude · Spisana lista zamówiona przez właściciela 13.12 w `docs/VITAUP_BACKLOG_2026-12-13.md` (12 punktów z proponowaną kolejnością) i pozycja ZDS-026 w `.ai/TASKS.md`. Diagnoza wylogowywania: w logach Supabase z ostatniej doby same logowania hasłem i zero odświeżeń sesji; w VitaUp brakuje wznowienia odświeżania tokenu po powrocie z tła, a błąd „brak sesji” kasuje sesję z Keychaina nawet przy problemie z siecią.

- 2026-12-12 · Claude · Nagrody bezpieczniej i jaśniej (zgoda właściciela na wszystkie propozycje): na monetach gwiazdka ★ zamiast „$” (kwoty dalej w zł); „Wypłacono/wypłata” → „Rozliczono/rozliczenie” (VitaUp, karta nagrody ZDS w tej gałęzi, potwierdzenia); jednorazowa karta „Zanim ustawisz nagrody” z przyciskiem „Rozumiem” w panelu rodzica (przycisk „Rozliczono” dopiero po potwierdzeniu, `vitaup.rewardAck.v1`); tryb bez konta domyślnie bez kwoty – skarbonka liczy monety, kwotę „ustala się z rodzicem”; `WSPARCIE.md` → „Zasady korzystania”; instrukcja zgłoszenia → odpowiedzi ankiety wiekowej o hazard/konkursy/nagrody. Poprawka: przy zerowej kwocie monety nie są oznaczane jako rozliczone. Zrzuty App Store odświeżone. Cache `zds-v111`.

- 2026-12-12 · Claude · Jasna informacja o nagrodach (decyzja właściciela): o nagrodzie, jej formie, wysokości i finansowaniu decydują wyłącznie rodzice, nie aplikacja ani jej autorzy; aplikacja nie przyznaje, nie przechowuje i nie wypłaca pieniędzy. Dodane w opisie App Store (PL/EN, osobna sekcja), notatkach dla recenzenta, WSPARCIE, polityce prywatności (+ `privacy.html`, `strony/`), w skarbonce, Klubie, panelu rodzica (karta zasad i wypłaty) i w ustawieniach trybu lokalnego. Cache `zds-v110`.

- 2026-12-12 · Claude · VitaUp, nagrody liczone jak w ZDS: skarbonka pokazuje „do odebrania” (`earnings`: monety od dnia startu + bonus za pełny tydzień pn–nd, minus wypłacone), z sumą zarobioną i wypłaconą. Nowe `rewardLedger` w `reward.js`: wypłacona kwota pokrywa monety od najstarszych, takie monety są srebrne z ptaszkiem (pasek tygodnia, skarbonka, historia, kalendarz). W skarbonce informacja o bonusie +5 zł za pełny tydzień i postęp tygodnia. Panel rodzica VitaUp: karta „Wypłata nagrody” z przyciskiem „Wypłacono X zł” (zapis `paid` w zasadach ZDS przez `vitaup_write_reward`). Testy: bonus, wypłata, kolejność. Cache `zds-v109`.

- 2026-12-12 · Claude · VitaUp: filtr transportu (`readOnlyFetch`) przepuszcza teraz `create_family` i `vitaup_delete_account` (tylko POST). Wcześniej oba były blokowane błędem READ_ONLY: nowe konto nie mogło założyć rodziny („Ten tryb VitaUp umożliwia wyłącznie odczyt danych”), a przycisk usuwania konta nic nie robił. Test w `tests/vitaup.test.js`. Cache `zds-v108`.

- 2026-12-12 · Claude · VitaUp, nowe konto: rodzina zakłada się automatycznie także przy starcie aplikacji z zapisaną sesją (wcześniej tylko przy ręcznym logowaniu, więc konto po potwierdzeniu e-maila było wylogowywane z błędem NO_PROFILE — logi 12.12, 13:52 UTC). Link potwierdzający z rejestracji VitaUp prowadzi na `vitaup-potwierdzono.html` (strona w `strony/`, do wgrania na `main` i dodania w Supabase → Redirect URLs); do tego czasu Supabase używa Site URL (strona ZDS). Cache `zds-v107`.

- 2026-12-12 · Claude · Logo wersja 1 (decyzja właściciela, wszędzie): jabłko w wklęsłym gnieździe na jasnym kaflu z szarą obwódką w kształcie maski iOS. Ikony iOS/PWA, logo w aplikacji, zrzuty App Store. `docs/VITAUP_APPSTORE_ZGLOSZENIE.md` zaktualizowany pod wydanie (build 18, podtytuł, usuwanie konta działa w bazie, konto recenzenta z potwierdzonym e-mailem). Cache `zds-v106`.

- 2026-12-12 · Claude · Ikona: limonkowa ramka rysowana jako superelipsa o kształcie maski iOS, więc jej rogi pokrywają się z zaokrągleniem ikony na ekranie głównym (wcześniej prostokąt z mniejszym promieniem wyglądał na „kanciasty”).

- 2026-12-12 · Claude · Jasny motyw: delikatne tło „szklana tafla” (lekki fiolet w lewym górnym rogu → lekka limonka w prawym dolnym) i półprzezroczyste karty z rozmyciem na wszystkich ekranach; ciemny motyw bez zmian. Cache `zds-v104`.

- 2026-12-12 · Claude · Logo (zatwierdzone): świecąca limonkowa ramka (poświata jak w dawnej ciemnej ikonie) na jasnym, wklęsłym kaflu z jabłkiem w gnieździe. Ikony iOS/PWA i zrzuty App Store odświeżone.

- 2026-12-12 · Claude · VitaUp: brak powiększania przy dwukrotnym dotknięciu (viewport `maximum-scale=1, user-scalable=no` + `touch-action: manipulation`). Mój sen: godziny zasypiania i pobudki ustawia się przeciągając końce łuku na tarczy (krok 5 min, odstęp min. 30 min), przyciski ±15 min zostają. Cache `zds-v103`. Tło „szklana tafla” (fiolet → limonka) tylko jako podgląd, czeka na decyzję.

- 2026-12-12 · Claude · Logo – poprawka właściciela: kafel z szaro-białym gradientem, wklęsły (cień wewnętrzny), głębsze gniazdo wokół jabłka, gruba ramka w jednolitej limonce, wyśrodkowana; nowe ikony iOS/PWA. Pełniejsze tłumaczenie EN (liczniki, wyzwania, tydzień, formularz posiłku, ustawienia lokalne, prywatność, dźwięk posiłku); własny przycisk „Dodaj zdjęcie” zamiast systemowego pola pliku. Nagłówek ustawień: samo logo (bez nachodzącego napisu „Profil osobisty”), przełącznik języka pod spodem. W trybie lokalnym nie pokazujemy komunikatu o braku połączenia z ZDS. Zrzuty odświeżone. Cache `zds-v102`.

- 2026-12-12 · Claude · Nowe logo VitaUp (zatwierdzone przez właściciela): duże zielone jabłko w wklęsłym gnieździe na jasnym tle, bez strzałki i licznika. Podmienione ikony iOS (cały `AppIcon.appiconset`, RGB bez przezroczystości), PWA (192, 512, apple-touch, `icon.svg`), logo w nagłówku i na ekranie startowym; napis „VitaUp” bez kursywy jak w logo; kolor manifestu jasny. Zrzuty App Store odświeżone. Cache `zds-v101`.

- 2026-12-12 · Claude · VitaUp (decyzja właściciela): na ikonach monet symbol „$” zamiast „zł” (kwoty w tekście nadal w zł); słowo „higiena” zastąpione „Twój dzień” (środek pierścieni, opisy, karta sklepu, podpisy zrzutów). Zrzuty App Store odświeżone. Cache `zds-v100`.

- 2026-12-12 · Claude · Karta App Store pod nowy wygląd: opis, podtytuł, słowa kluczowe, tekst promocyjny i informacje o wydaniu (PL/EN) z pierścieniami, snem, licznikiem i skarbonką; notatki dla recenzenta (pierścienie, logo, dźwięk licznika bez uprawnień). Polityka prywatności (od 12.12): sen i licznik tylko na urządzeniu; opis automatycznej przestrzeni rodziny dla nowego konta (ZDS-026), wcześniej opisanej jako planowana; `privacy.html` i `strony/` odświeżone. Interfejs EN: ok. 200 nowych tłumaczeń, ekrany VitaUp i ustawienia lokalne tłumaczone przez `ZdsI18n.fragment`. Zrzuty EN z angielskim interfejsem i angielskimi przykładowymi daniami. Cache `zds-v99`.

- 2026-12-12 · Claude · Nowe zrzuty do App Store w wyglądzie Soft Pro: 7 ekranów 1290 × 2796 (pierścienie, moneta, licznik, sen, Klub, posiłki, ciemny motyw) w ramce z podpisami PL/EN, fikcyjny profil „Alex”. Generator `tools/appstore-screenshots.py` (Python Playwright + Chrome) zastąpił `.cjs`; `npm run appstore:zrzuty`. Zaakceptowane przez właściciela.

- 2026-12-12 · Claude · VitaUp Soft Pro (projekt R2 + R3 zaakceptowany przez właściciela). Jasny miękki motyw domyślny (tło #E8ECF2, karty z miękkim cieniem) i ciemny z limonką; przełącznik Jasny/Ciemny w „Więcej” i w ustawieniach. Ekrany startowe (wybór profilu, plan, logowanie) mają wersję jasną. Nagłówek: logo zawsze wraca do Dziś, po prawej skarbonka z sumą monet, kalendarz i ustawienia (także na zakładkach Przepisy/Sprawdź). Dziś: cztery pierścienie od zewnątrz – posiłki, ruch, woda, sen – z wynikiem „higiena dnia” (35/25/20/20); dotknięcie pierścienia lub legendy otwiera sekcję. Nowe ekrany: Mój sen (tarcza 24 h, godziny ±15 min, zapis nocy i stałego planu, ostatnie 7 nocy) i Licznik treningowy (stoper z międzyczasami, timer, interwały praca/przerwa/rundy, licznik powtórzeń, sygnał dźwiękowy, „Zapisz jako aktywność”), akcent limonkowy, przerwa szaroniebieska. Klub: skarbonka z monetami tygodnia na górze. Sen i licznik zapisują się tylko na telefonie (`vitaup.sleep.v1`), format dziennika ZDS i baza bez zmian. Cache `zds-v98`. Testy Node (nowe przypadki snu, licznika i pierścieni) i klikanie w Chrome 390 × 844.

- 2026-12-12 · Claude · VitaUp: rejestracja i logowanie. (1) Konkretne komunikaty błędów zamiast ogólnego „Nie udało się połączyć z bazą ZDS” (rejestracja wyłączona, niepotwierdzony e-mail, konto już istnieje, limity e-maili i prób, zły adres, brak hasła, brak internetu; przy nieznanym błędzie dopisany kod). (2) Nowe konto bez rodziny: po zalogowaniu aplikacja sama zakłada rodzinę (`create_family`), zakładający jest rodzicem – wcześniej nowe konto kończyło się błędem NO_PROFILE. (3) Hasło przy rejestracji min. 6 znaków. Cache `zds-v97`. W bazie (12.12, przez Claude na prośbę właściciela): potwierdzony e-mail konta testowego założonego w panelu bez potwierdzenia. Rejestracja w Supabase była wyłączona (`signup_disabled` w logach Auth) – włącza właściciel w panelu.

- 2026-12-11 · Claude · Dane recenzenta Apple (konto testowe i telefon) automat bierze z sekretów `ASC_DEMO_USER`, `ASC_DEMO_PASSWORD`, `ASC_REVIEW_PHONE`, bo repozytorium jest publiczne; pliki w `review_information` zostają ze znacznikami `UZUPELNIJ` i nic wrażliwego nie trafia do repo.

- 2026-12-11 · Claude · Statyczne strony VitaUp w `strony/` (strona główna, polityka prywatności, wsparcie, wspólny `s.css`) z generatora `tools/render-vitaup-site.cjs` (`npm run strony`), budowane z tych samych plików Markdown co dokumentacja. Wdrożenie na Vercel nieudane z tej sesji (403, brak uprawnień do tworzenia projektu); instrukcja w sekcji 10 `docs/VITAUP_APPSTORE_ZGLOSZENIE.md`. Adresy w karcie sklepu zostają na linkach GitHub do czasu wdrożenia.

- 2026-12-11 · Claude · Czat rodzinny wyłączony w wydaniu VitaUp 1.0 (decyzja właściciela): akcja `chat-open` poza `vitaupActions`, brak pastylki czatu w nagłówku, test pilnuje obu. Powód: nowa ankieta wiekowa Apple daje aplikacjom z funkcjami społecznościowymi co najmniej 13+ i oznaczenie „Social Media”; bez czatu VitaUp zostaje w 4+. Czat w ZDS działa bez zmian.

- 2026-12-11 · Claude · Materiały do App Store: `fastlane/metadata` (PL i EN: nazwa, podtytuł, opis, słowa kluczowe, tekst promocyjny, nowości, dane recenzenta), `fastlane/screenshots` (6 zrzutów 1290 × 2796 z `tools/appstore-screenshots.cjs`, `npm run appstore:zrzuty`), workflow „VitaUp — karta App Store” (fastlane deliver na sekretach ASC, bez builda i bez zgłoszenia do recenzji), `docs/VITAUP_APPSTORE_ZGLOSZENIE.md` z odpowiedziami do deklaracji prywatności i kategorii wiekowej, `docs/WSPARCIE.md`. Wdrożone usuwanie konta i danych w aplikacji (Ustawienia → „Konto i dane”) z `ZdsSync.deleteAccount` i funkcją `supabase/vitaup/usuwanie-konta.sql` do uruchomienia w bazie; bez niej przycisk pokazuje kontakt mailowy. Polityka prywatności opisuje zakres usunięcia. `TARGETED_DEVICE_FAMILY = 1` (tylko iPhone, brak wymogu zrzutów iPada). Cache `zds-v95`. Testy Node z nowymi przypadkami usuwania konta.

- 2026-12-11 · Claude · VitaUp, nowy wygląd zaakceptowany przez właściciela: na Dziś na górze moneta dnia z krokami i serią, potrójny pierścień (woda, posiłki, ruch), szybkie dodawanie (+1 woda, posiłek, ruch, zdjęcie), wyzwanie tygodnia i karta „Twój tydzień”; Postępy z podsumowaniem tygodnia; Vita Club z poziomem, punktami i wyzwaniami; panel „Co dodajemy?”; w menu Klub zamiast Ruchu (Ruch w Więcej i na Dziś); zwięźlejsze zjedzone posiłki i wyróżniony najbliższy. Liczniki motywacji liczone z dziennika, bez nowych pól w stanie i bez zmian bazy. Ekran startowy (płeć, imię, logowanie) bez zmian, `main` bez zmian. Cache `zds-v94`. Testy Node, klikanie w Chromium 390 × 844, `ios:sync`; galeria 14 ekranów.

- 2026-12-11 · Codex · Przekazanie VitaUp po tagu 11: aktualny opis funkcji, danych, UI, CI/TestFlight, polityki prywatności i otwartych warunków App Store w `docs/VITAUP_HANDOFF_2026-12-11.md`; wpis dla Claude w `.ai/FROM_CHATGPT.md`, odsyłacze w `CLAUDE.md`, `STATE.md` i dokumentach wydania. Bez zmian kodu aplikacji, `main` i bazy.

- 2026-12-09 · Codex · VitaUp: zatwierdzona ikona limonka/czerń (pełny katalog iOS), import/eksport formatu 1 i cofnięcie lokalnego przywracania, natywny eksport pliku, testy izolacji i quota. Cache v87.

- 2026-12-09 · ChatGPT · VitaUp Sport Energy: ciemna paleta carbon/volt, nowy dashboard, kalendarz, Posiłki, Move Zone, Hydro, Vita Club, Family Hub i zapisy wyłącznie w fikcyjnym demo. Cache `zds-v84`. Bez zmian `main` i transportu odczytu ZDS.

- 2026-12-08 · Codex · VitaUp: jedno wejście do panelu rodzica w Ustawieniach, powrót do dziennika dziecka, domyślny motyw systemowy i czytelniejsza paleta ciemna. Dodano jednorazowe parowanie telefonu dziecka przez QR, odczyt tego samego dziennika ZDS i automatyczne odświeżanie na ekranie Dziś. Cache `zds-v82`.
- 2026-12-08 · Codex · VitaUp otwiera się w jasnym motywie i pokazuje najpierw dietę dziecka. Panel rodzica wymaga potwierdzenia, a pomiary i notatki są pobierane dopiero po jego włączeniu. Na ekranie startowym są rejestracja w ZDS oraz demo bez połączenia z bazą. Cache `zds-v81`.
- 2026-12-08 · Codex · VitaUp, wariant A/02: jabłko z falą i napisem VitaUp na iOS i w PWA, jasna i ciemna paleta oraz podgląd web z przykładowymi profilami. Cache `zds-v80`.
- 2026-12-08 · Claude · VitaUp w TestFlight (tag `vitaup-testflight-4`, Actions #10). Przekazanie dla innych agentów: `.ai/FROM_CLAUDE.md`.
- 2026-12-08 · Claude · podpis VitaUp tylko dla celu App (Release) w pbxproj na runnerze; profil w wierszu poleceń xcodebuild psuł pakiet SPM Capacitor. Tag `vitaup-testflight-3`: klucz, certyfikat i profil przeszły kontrolę.
- 2026-12-08 · Claude · workflow VitaUp iOS na `macos-26-intel`: runnery arm64 `macos-26` nie były przydzielane (brak mocy po stronie GitHub).
- 2026-12-08 · Claude · podpis VitaUp bez hasła `.p12`: sekrety `APPLE_DIST_CER_BASE64` + `APPLE_DIST_KEY_BASE64`, paczka `.p12` budowana na runnerze, kontrola zgodności klucza, certyfikatu i profilu.
- 2026-12-08 · Codex · GitHub Actions dla VitaUp. Kompilacja iPhone na macOS, artefakt symulatora i przesyłanie do TestFlight po podpisie.

- 2026-12-08 · Codex · VitaUp na gałęzi wydania, projekt iOS, sesja Keychain i odczyt istniejących profili ZDS. Cache `zds-v79`.

- 2026-12-08 · Codex · nazwa VitaUp w demo, PWA i raportach. Cache `zds-v78`.

- 2026-12-08 · Codex · tryb PL / EN demo, przełącznik w nagłówku ustawień i angielskie treści wbudowane. Cache `zds-v77`.
- 2026-12-08 · Codex · demo rodzinne: konta testowe, role, jednorazowe kody i QR, sesja serwerowa oraz wyodrębniony magazyn.
- 2026-12-08 · Codex · ZDS-010–013: pomiary (851ada6), odczyt Tanita (2b2e628), OCR zaleceń (e7b4b56) i dane rodzica (PR ZDS-013).

- 2026-12-07 · Claude · zlecenie dla ChatGPT: pomiary, odczyt ze zdjęcia, notatki ze skanów (`docs/HANDOFF_POMIARY_NOTATKI.md`, ZDS-010…013)
- 2026-12-07 · Claude · dokumentacja współpracy agentów (`AGENTS.md`, `CLAUDE.md`, `.ai/`, `docs/`)

## Historia (z git)

### 2026-12-05

- `1ad1ea1` Godziny posiłków w panelu rodzica (domyślnie 7:00–19:00 co 3 h), synchronizowane w rodzinie

### 2026-12-03

- `97ef5f5` Panel rodzica: start od podglądu dziecka, przełącznik Mój panel, sekcja Info od lekarza – dieta (treść wgrywana z pliku, synchronizowana prywatnie)
- `0ac2cb3` Test RLS: dane testowe bez imienia i pomiarów dziecka
- `04598d9` Niski IG z zaleceń 03.12: nowe produkty i zakazy, 18 przepisów, filtr diety i sortowanie po IG, plakietki IG; większa pomarańczowa zębatka
- `81641e9` Dania dla mnie: przepisy do oglądania u dziecka, prośba o danie, pomarańczowa prośba u rodzica z dodaniem do planu albo odpowiedzią innym razem

### 2026-12-02

- `ec2d15c` Dziennik posiłków wstecz z kalendarza i ukrycie planu dziecka

### 2026-11-27

- `14884c9` Kopia zapasowa: plik i baza (family_backups), przywracanie z kopią bezpieczeństwa i cofnięciem
- `5ff4c40` Podgląd kalendarza miesiąca pod datą w nagłówku i czat rodzinny z wykrzyknikiem u rodzica
- `a5a1340` Duży włącznik trybu rodzica na górze ustawień, klawiatura PIN, tryb trwa do ręcznego wyłączenia
- `69ca003` Czat: bezpieczne usuwanie własnych wiadomości (potwierdzenie i 10 s na cofnięcie)
- `9b63df0` Czat: niższe okno dopasowane do klawiatury, mniejsze szybkie odpowiedzi, płaskie przyciski bez białej poświaty (też w ciemnych motywach)
- `c129e19` Wyraźny podgląd cudzego profilu (pasek, ramka, nagłówek) i oznaczenie własnych ustawień

### 2026-11-24

- `5558fdd` Monetki motywacyjne: fiolka z 7 monetami między kapsułkami, karta dzisiejszej monety, licznik i zasady nagrody w panelu rodzica
- `546be6b` Monetki: elastyczne zasady (progi, ruch zamiast posiłku), monety w kalendarzu planu, przyznawanie i cofanie monety wstecz

### 2026-11-23

- `197d12d` Kalorie przy dodawaniu i proponowaniu dla wszystkich, zamykanie formularza bez zapisu, zdjęcia w raporcie przypięte do posiłku, ładniejszy mail z podsumowaniem

### 2026-11-22

- `1fd3b96` Automatyczne logowanie: zapamiętane dane na telefonie, ponowne logowanie przy wygasłej sesji i przy odświeżaniu
- `9497bf7` Podpowiedzi przy wpisywaniu dań i napojów z bazy (z kolorem oceny), mleko na początku napojów

### 2026-11-21

- `cfa4695` Wpisy syna na pomarańczowym tle; automatyczna synchronizacja po powrocie do aplikacji i co minutę
- `80d41e8` Supabase: adres projektu
- `7bca88b` Supabase: klucz anon (publiczny), synchronizacja włączona
- `1fd09d0` Logowanie kodem z maila (działa w aplikacji z ekranu iPhone)
- `2997eb9` Logowanie e-mailem i hasłem (działa w aplikacji z ekranu iPhone), komunikaty błędów po polsku
- `e76fdec` Pole hasła w stylu aplikacji, komunikat o wyłączonych rejestracjach po polsku
- `c613212` Komunikat o zablokowanej rejestracji po polsku z instrukcją
- `75087fd` Duży okrągły przycisk odświeżania i synchronizacji w nagłówku
- `92e3be4` Telefon dziecka: bez trybu rodzica tylko profil dziecka, bez zmiany profilu, statystyk i synchronizacji
- `775a1d3` Rodzic dodaje potrawy plusikiem (błękitne, od rodzica); każdą pozycję można poprawić dotknięciem i usunąć, także z poziomu dziecka
- `95089c9` Rozpoznawanie odmian słów (jabłko/jabłka), niejednoznaczne nazwy jako 'zależy od rodzaju', wyszukiwarka Sprawdź z odmianami, testy
- `bb4d67a` Propozycje dań: fioletowy przycisk przy posiłku, potwierdzanie ✓ i odrzucanie ✕ przez drugą stronę
- `2913cea` Propozycje: zawsze widoczny zielony ✓ i czerwony ✕, znacznik zaakceptowanej i odrzuconej
- `120b584` Nieaktywny ✓ w jasnej zieleni
- `a851cf9` Pasek do następnego posiłku nad wodą i posiłkami, kolor od zielonego do pomarańczowego, fioletowy w porze posiłku
- `7bc1447` Oscypek, kasza pęczak, makaron ryżowy w zasadach (dopisane, do potwierdzenia); zdjęcie zjedzonego dania
- `8119edc` Aparat w pastylce Zjedzone, kilka zdjęć na posiłek, zawsze widoczne
- `4f85c4f` Potwierdzanie usuwania, Dodaj/Zaproponuj pod daniami, dźwięk pory posiłku, motyw ciemny, spalone kcal, raport Excel ze zdjęciami
- `ea63b4e` Wpisy syna w statystykach i kaloriach (szacunek porcji), spalone kcal także dla dziecka, motywy ciepły i szary, zagęszczony wygląd, mniejsze zdjęcia i przyciski
- `76643f5` Marginesy wpisów, większe Zjedzone, Zaproponuj tylko przy śniadaniu, obiedzie i kolacji, nazwa posiłku we wgłębieniu
- `11d7679` Bez okręgu w Posiłkach, większe kapsułki, kapsułka posiłków w segmentach, odcienie segmentów dnia, delikatniejsze wpisy i propozycje
- `3fc260c` W-F na początku aktywności, delikatne podziałki kapsułek, mocny kolor Aktywności, napoje od herbaty zielonej, czarnej, melisy, soku i jogurtu
- `b9e77a1` Aktywności: ćwiczenia wieczorne w domu i judo na początku, wszystkie jako kafelki z czasem i kcal
- `f03d0d9` Aktywności: Ćwiczenia w domu, bez hulajnogi, tańca i siłowni
- `5b2561c` Kapsułki wody i posiłków: wypełnienie przycięte do kształtu kapsułki (poprawka dla iPhone)
- `9be0248` Aktywności: koszykówka
- `cad157f` Menu: Dziś, Plan, Przepisy, Sprawdź; trybik ustawień w prawym górnym rogu; zielony Dodaj własny przepis na górze; plan na dziś widoczny w zakładce Dziś
- `d1518b6` Trybik ustawień idealnie okrągły
- `4ecbf08` Trybik w rogu karty bez cienia, duży wycentrowany przycisk synchronizacji
- `3fc94fa` 30 przepisów z rybą, 10 nowych przekąsek na drugie śniadanie, motywy zielony i błękitny
- `5673189` Wspólny plan, własne przepisy, zakupy i spiżarnia dla całej rodziny (tabela family_data, scalanie pozycja po pozycji)
- `66e1eed` Motyw Morski (Pelagia): granat, piasek, koral i fiolet
- `4938310` Motyw Leśny (Laur): krem, butelkowa zieleń, oliwka, terakota

### 2026-11-20

- `a9099ee` Start projektu: README
- `172fb60` Szkielet PWA: dziennik, woda, profile, wyszukiwarka zasad dietetyka
- `e16daa9` Synchronizacja rodziny przez Supabase: schemat z RLS, klient, testy
- `59c0189` Gotowanie w domu: przepisy TM6/air fryer z oceną zgodności, tryb gotowania, plan tygodnia, lista zakupów
- `7e23d7b` Pieczone warzywa z air fryera: 1 łyżeczka oliwy zamiast łyżki (zalecenie: bez pieczenia z dodatkiem tłuszczu)
- `3497bc9` Więcej przepisów, przekąski i napoje, kawa dla dorosłych, nowy pastelowy styl
- `ac633ff` Nowa ikona: zielone jabłko na miękkiej karcie, wersje PNG i apple-touch-icon
- `10eb0bc` Większe pola dotyku przycisków (min. 44 px, główne 52 px)
- `51847b6` Plan tygodnia i miesiąca, własne dania, aktywności, tryb rodzica w Profilach, kolumny w Sprawdź, zagęszczony wygląd
- `3aba371` Sprawdź: pastylki nie nakładają się, czytelniejsze kolumny
- `44b9eaf` Przepis: wygodne dodawanie do planu pod oceną (posiłek i dzień jednym dotknięciem)
- `f422322` Powitanie Franek, mocniejsze kolory, 14 nowych przekąsek, wpisy syna (dania i napoje), statystyki dla rodzica
- `6abd0a3` Franek, okrągły plusik, przepisy dla rodzica, eksport statystyk, 31 dań z kurczakiem, soczysta ikona z kcal
- `79fd3ee` Ikona: okrągłe soczyste jabłko w pastylce, mały napis kcal
- `af88d80` Ikona: większa pastylka i jabłko
- `e376d40` Aktywność i napoje: płaskie przyciski bez artefaktów cienia, mniejsze o 30%, bledsze odcienie; mniejszy plusik
- `2a5d748` Statystyki: kcal z planu dla zjedzonych posiłków, czytelny pusty stan, udostępnianie na iPhonie; aktualizacje bez podwójnego odświeżania
- `f6ec3cd` Wpisy syna na ciemniejszym fioletowym tle
- `f44277b` Mniejsze wklęsłe wpisy syna, Sprawdź: dotknięta pozycja na górę, plan: dni na zmianę jaśniejsze i ciemniejsze
- `08181de` Wpisy syna na ciemnoszarym tle
- `ec5790b` Wpisy syna na szarym tle (wzór od użytkownika)
- `2dbb62b` Ocena wpisu po prawej, przy przycisku usuwania
- `7ca718a` Wpisy syna na jasnoszarym tle pasującym do palety

- 2026-12-10 · VitaUp UX: woda przed posiłkami na Dziś, widoczny brakujący krok motywacji, działające potwierdzenie posiłku i podpisane dodawanie szczegółów, dokładny czas aktywności, czytelne kroki onboardingu zamiast pozornych kropek. Dwie spójne palety aplikacji i panelu rodzica: ciemna oraz jasna z różowym akcentem. Gałąź feature/vitaup-ux-fixes, bez zmian main i bazy.
- 2026-12-09 · VitaUp: samodzielny tryb lokalny, edycja i usuwanie wpisów, profil, godziny, eksport kopii. Bez zmian main i bazy.
