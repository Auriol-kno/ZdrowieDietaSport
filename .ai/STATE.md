# STATE – stan projektu

## 29.12.2026 · TestFlight 1243, karta App Store 1.5

- Opisy, nowości i uwagi dla recenzenta uzupełnione o plan na jutro, kolory, odzyskiwanie hasła i kopię danych. Zrzut profilu rodzica z nowym wyglądem, składany z trzech uruchomień symulatora (bez smug).
- Kropka przy „Kolor” ma kolor Limonki w profilu bez konta. Cache `zds-v144`.

## 29.12.2026 · TestFlight 1242

- Link do profilu dorosłego: „Mój profil” w kolorze akcentu (widok dziecka, panel rodzica, dolny pasek panelu). W drugą stronę „Profil: imię”, także w Swift.
- „Kolor aplikacji” ma też tryb Jasny/Ciemny (`vuModeChips`), także w panelu rodzica. U dorosłych zastępuje osobną sekcję „Wygląd”, dziecko ma ją bez zmian.
- Usunięty przełącznik „Ekrany w Swift”: „Dziś” i „Posiłki” dorosłego na iPhonie są zawsze w Swift. Cache `zds-v143`.

## 29.12.2026 · TestFlight 1241

- Tło pod zegarem: `body::before` (nigdy w `#view`). Przyszłe dni w pasku tygodnia otwierają plan (`plan-open`). Cache `zds-v142`.

## 29.12.2026 · TestFlight 1240

- „Więcej” działa, WebView na cały ekran, dolny pasek przy krawędzi (WWW: koniec `styles.css`, Swift: `tabs`), „Kopia danych” w jednym miejscu. Cache `zds-v141`.
- Pasek i odstępy zmieniaj w obu miejscach naraz.

## 29.12.2026 · TestFlight 1239
- „Nie pamiętam hasła”: e-mail → kod z wiadomości → nowe hasło i od razu zalogowanie. Potwierdzenie nowego konta także kodem, z przyciskiem „Wyślij nowy kod”. Wymaga własnego SMTP i `{{ .Token }}` w szablonach Supabase (krok właściciela).
- „Wyloguj się” na górze ustawień i panelu rodzica (tam wcześniej go nie było) oraz na końcu „Więcej”, z pytaniem o potwierdzenie. W profilu bez konta „Wyloguj się lub zmień profil”.
- Błędy Supabase zachowują kod (`unwrap`), więc komunikaty są konkretne. Cache `zds-v140`.

## 29.12.2026 · TestFlight 1238
- Błąd krytyczny: bez zapisanej sesji (nowa instalacja, wylogowanie) iOS zwracał z Keychain `undefined`, odczyt `.value` rzucał TypeError i logowanie ani rejestracja nie wychodziły z telefonu, a aplikacja pisała „brak internetu”. Naprawione w `authOptions` i w `VitaUpKeychain.get`; atrapa w teście zachowuje się teraz jak iOS.
- Ten sam błąd występował przy każdym starcie telefonu rodzica (sprawdzenie klucza dziecka), więc konto łączyło się dopiero po 2 s z ekranem ponownego łączenia.
- Komunikat o sieci tylko przy prawdziwym błędzie sieci. Gdy sieć nie przepuszcza do serwera, aplikacja radzi wyłączyć Wi-Fi (`reachable`).
- Test na symulatorze loguje się błędnym hasłem na prawdziwym serwerze (bez zakładania kont). Cache `zds-v139`.

## 29.12.2026 · TestFlight 1237
- Ekran startowy: góra bez zmian, a pod wyborem profilu zawsze „Utwórz konto” i „Zaloguj się na inne konto” (decyzja właściciela). Rejestracja ma ten sam wygląd co logowanie i pole „Twoje imię”. W ustawieniach profilu bez konta na górze: „Utwórz konto”, „Zaloguj się na konto”, „Zmień lub dodaj profil”.
- Błąd: nowe imię na ekranie startowym otwierało stary profil z telefonu. Teraz zakłada osobny profil, a poprzedni zostaje na liście „Na tym telefonie” ze wszystkimi wpisami, snem i kolorami (`vuLocalSwap`, klucz `vitaup.local.more.v1`, do 6 profili).
- Odświeżenie ekranu startowego nie kasuje wpisywanego tekstu (`vuGatePaint`). Rejestracja zajętym adresem mówi, że konto już istnieje, zamiast odsyłać do skrzynki.
- Błąd: przy zapamiętanym koncie i słabym internecie ekran startowy blokował wszystkie przyciski na 25–40 s, więc nie dało się założyć ani konta, ani profilu. Teraz jest gotowy po 3 s, a łączenie trwa w tle i ustępuje, gdy ktoś zacznie coś innego (`vuLoadCancel`). Logowanie na inne konto ma własnego klienta i przy niepowodzeniu przywraca zapamiętaną sesję (`otherAccount`).
- „Spróbuj połączyć ponownie” → „Połącz ponownie” (decyzja właściciela).
- Cache `zds-v138`.

## 29.12.2026 · TestFlight 1236
- Ślimak w wersji web (profil bez konta, dziecko): tor pod palcem liczony z miejsca dotknięcia, a nie z kliknięcia linii SVG. Powiększanie jak w Swift: dotknięcie wybiera, drugie otwiera dział, przytrzymanie 0,3 s i przesuwanie powiększa kolejne tory, zwykłe przesunięcie przewija ekran. Pusty wybrany tor dostaje odcień swojego koloru (`vuArcSizes`, `vuArcBind`).
- „Kolor aplikacji” działa w profilu bez konta: Limonka (domyślna), Grafit, Błękit, Popielaty róż zmieniają tło, nagłówek i przyciski. Wybór także w Ustawieniach. Wcześniej paleta włączała się tylko w profilu dorosłego z kontem rodziny (`vuTintNow`).
- Pasek „za ile następny posiłek” na każdym koncie nad ślimakiem (web i Swift), dotknięcie otwiera Posiłki, odświeżanie co 30 s także na kontach rodziny (`vuNextBar`, `vuNextTick`).
- `tools/ios-dotyk`: test dotyku w prawdziwej aplikacji na symulatorze (XCUITest), uruchamiany z podglądem Swift.
- Cache `zds-v137`.

## 28.12.2026 · TestFlight 1235
- Ślimak (web i Swift): pierwsze dotknięcie powiększa część, drugie dotknięcie tej samej części otwiera jej dział. Przycisk „Otwórz” zostaje.
- Trening: dotknięcie dnia w planie dodaje jednorazową aktywność (rodzaj, godzina, minuty), także do 4 tygodni naprzód; opuszczona jednorazowa nie przerywa serii.
- Rozwój od nowa w jednym oknie: samopoczucie, potrzeba, jeden krok, wieczorem „Jak poszło?”. „Moja droga” pokazuje, co służy. Kierunek jest nieobowiązkowy. Dane tylko na telefonie.
- Angielski w całej aplikacji: moduły dorosłego, 1000 kart MOTIVA (`data/motiva.en.json`), Swift i prośby o uprawnienia. Stały audyt: `tools/vitaup-en-audit.cjs`. Dorośli z angielskim interfejsem mają teraz poziomy zamiast monet i Klubu.
- Karta App Store 1.5: nowe opisy, nowości, uwagi dla recenzenta, polityka prywatności i 10 zrzutów PL/EN. Ekran rodzica pochodzi z symulatora (`docs/sklep`), dane są fikcyjne (`tools/sklep-dane.js`). Nic nie wysłano do App Store Connect. Cache `zds-v136`.

## 28.12.2026 · TestFlight 1234
- Ślimak (web i Swift): dotknięcie lub przytrzymanie tylko wybiera i powiększa część, sekcję otwiera przycisk „Otwórz” w nagłówku nad ślimakiem. Puszczenie palca niczego nie uruchamia.
- „Kolory ślimaka” tylko w Ustawieniach, zaraz pod „Dźwięki i przypomnienia”.

## 28.12.2026 · TestFlight 1233
- Swift: przewijanie działa, gdy palec leży na ślimaku. Gest SwiftUI (przytrzymanie z przeciąganiem) zastąpiły rozpoznawacze UIKit (`RingTouch`); powiększanie torów po przytrzymaniu 0,35 s.
- „Kolory ślimaka” (Więcej i Ustawienia): kolor każdej części z palety albo własny, osobno dla profilu, tylko na tym telefonie (`vitaup.rings.v1.<profil>`), także w Swift.
- Koło „+” i koło aktywności: środki ikon na jednym okręgu, środek w środku.
- Pasek dni: strzałki i przesunięcie palcem do poprzedniego tygodnia, w przód najdalej do bieżącego.

## 28.12.2026 · TestFlight 1232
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

- 2026-12-20 · Claude · Mój sen: biblioteka „Ciekawostki o śnie” (36 pytań w 6 tematach, warstwy „W skrócie” i „Chcę wiedzieć więcej”, źródła i grupa badań przy każdej odpowiedzi; treść w `sen-wiedza.js`), wyszukiwarka odporna na polskie znaki i odmianę, tematy, rozwijanie w miejscu bez skakania listy; karta „Podróż przez noc” (przykładowy hipnogram, opisy N1/N2/N3/REM, porównanie początku i końca nocy, wyłącznik animacji, prefers-reduced-motion); „Wycisz się” – 4 ćwiczenia z Zacznij/Pauza/Zakończ, dźwięk domyślnie wyłączony, wygaszanie ekranu, bez punktów; „Wieczór” (ćwiczenie dnia) i „Poranek” (nocne pobudki, „Czy coś wczoraj pomogło?”, myśl zostawiona na dziś); panel rodzica: „Sen – obserwacje z kilku nocy” z liczbą wpisów (min. 3, bez przyczyn). Dane lokalne per profil w `vitaup.sleep.v1` (`morning`, `tomorrow`), stare wpisy zgodne. Cache `zds-v125`. Test `tests/vitaup-sen.test.js`, podgląd `tools/vitaup-sen-preview.cjs` → `docs/vitaup-preview/sen-*.png`. Gałąź `feature/vitaup-sen-ciekawostki-1220`, czeka na akceptację podglądu.

- 2026-12-19 · Claude · VitaUp 1.4: Apple odrzucił kompilację 1.3 z tagu `vitaup-testflight-1219` (90062/90186: wersja 1.3 już zatwierdzona, pociąg zamknięty). `MARKETING_VERSION = 1.4`, nowe notatki wydania PL/EN. Wydanie TestFlight 1220.

- 2026-12-19 · Claude · Naprawa po pracy ChatGPT/Codex z 19.12. (1) Kompilacja iOS padała od `ae48bd9` (wydruk dla dietetyka): `VitaUpPrint.pluginMethods` bez jawnego typu dawało `[CAPPluginMethod?]` i klasa nie spełniała `CAPBridgedPlugin` (VitaUp iOS #99, błąd w logu Xcode). Poprawka z `0cc9e91` przeniesiona na `release/vitaup`. (2) Przebieg #100 z `[testflight-1219]` został anulowany, więc tag `vitaup-testflight-1219` nie powstał i nic nie trafiło do TestFlight. (3) Graficzny podgląd padał od 16.12: skrypt czekał na usuniętą klasę `.vu-daily`, a potem na dwa przyciski `cal-peek`. Naprawione w `tools/vitaup-preview.cjs`, 14 podglądów odświeżonych. `npm test` zielone.

- 2026-12-19 · ZDS-031 · W statystykach panelu rodzica dodano dwujęzyczny wydruk A4 za wybrany okres: dania i kcal w jednym wierszu, woda, napoje, aktywności i dzienne sumy. Braki oznaczono kreską, a niepełne sumy opisano. Cache zds-v123. Chromium: 14 dni na 3 stronach dla danych testowych. Do sprawdzenia AirPrint na iPhonie.

> **VitaUp 1.1, 13 grudnia 2026:** gałąź `feat/vitaup-1-1` od `release/vitaup`, cache `zds-v112`, `MARKETING_VERSION = 1.1`. Dwanaście zamówionych zmian z `docs/VITAUP_BACKLOG_2026-12-13.md` wykonanych: zapamiętane logowanie, licznik (stop, dźwięk z ustawień, ekran bez wygaszania), kapsel „+ Dodaj posiłek” przy porze posiłku, kilka dań w posiłku z podpowiedziami, plan na trzy dni z bazą potraw i propozycjami dziecka, budzik snu, zakres dat raportu, rozliczenie częściowe, panel rodzica w nowym wyglądzie. Pełna lista funkcji i pułapek dla agentów: `docs/VITAUP_STAN_APLIKACJI.md` (15.12). Od 15.12 ustawienia dźwięków mają własny ekran „Dźwięki i przypomnienia” w „Więcej”. Od 14.12: przypomnienie o porze posiłku (domyślnie włączone, własny dźwięk, wyłącznik w karcie na ekranie Posiłki, powiadomienia iOS `VitaUpAlarm.setMeals`) oraz karta App Store z przesłaniem „motywacyjna aplikacja do budowania zdrowych nawyków”. Aplikacja jest w App Store od 14.12 w wersji 1.0; 1.1 czeka na zgłoszenie. Poprawki po teście 13.12 (wydanie 24, cache `zds-v113`): podpowiedzi dań pod polem zamiast w pasku klawiatury, wybór dania w karcie posiłku z przewinięciem, plan rodzica na dowolny dzień kalendarza w zakładce Plan, odblokowane dodawanie i edycja pomiarów u rodzica, baza potraw także na ekranie planu, „Zaproponuj na jutro” przy każdym posiłku. Wydane 13.12: obie funkcje SQL uruchomione w Supabase (`vitaup_delete_account`, `vitaup_write_recipes`), scalenie `a8387a4` na `release/vitaup`, tag `vitaup-testflight-23`, wysyłka do App Store Connect zakończona powodzeniem. Następny krok właściciela: test na iPhonie po przetworzeniu kompilacji przez Apple.
>
> **VitaUp, 12 grudnia 2026 (gotowe do App Store):** `release/vitaup` z wyglądem Soft Pro, logo wersja 1 (szara obwódka), tłem szklanej tafli, snem z przeciąganiem po tarczy, licznikiem, EN, cache `zds-v106`. Następny krok właściciela: tag `vitaup-testflight-18`, test na iPhonie, wgranie zrzutów/tekstów, ankiety prywatności i wieku, zgłoszenie do recenzji (lista w `docs/VITAUP_APPSTORE_ZGLOSZENIE.md`).
>
> **VitaUp, 12 grudnia 2026 (Soft Pro):** nowy wygląd R2 + R3 na `release/vitaup` (ZDS-027): jasny motyw domyślny, cztery pierścienie z higieną dnia, Mój sen, Licznik treningowy, skarbonka w nagłówku i Klubie, jasne ekrany startowe. Cache `zds-v98`. Do zrobienia przez właściciela: tag `vitaup-testflight-14`, test na iPhonie. Karta App Store, polityka i zrzuty zaktualizowane; interfejs EN uzupełniony (cache `zds-v99`, wymaga tagu 15).
>
> **VitaUp, 12 grudnia 2026:** rejestracja – czytelne błędy i automatyczne zakładanie rodziny dla nowego konta (ZDS-026), cache `zds-v97`. W Supabase rejestracja była wyłączona; wymaga włączenia przez właściciela i nowego tagu TestFlight.
>
> **VitaUp, 11 grudnia 2026:** bieżący stan gałęzi `release/vitaup`, TestFlight 11, polityki i ograniczeń App Store jest w [`docs/VITAUP_HANDOFF_2026-12-11.md`](../docs/VITAUP_HANDOFF_2026-12-11.md). Poniższe wpisy dokumentują wcześniejsze etapy i nie zastępują aktualnego kodu. `main` pozostaje odrębną działającą PWA ZDS.
>
> **VitaUp, 11 grudnia 2026 (App Store):** materiały zgłoszeniowe i usuwanie konta gotowe w repo; otwarte po stronie właściciela: uruchomienie `supabase/vitaup/usuwanie-konta.sql`, konto testowe dla recenzenta, decyzja o czacie (kategoria 4+ albo 13+), tag TestFlight 12, deklaracja prywatności i kategoria wiekowa w App Store Connect. Szczegóły: `docs/VITAUP_APPSTORE_ZGLOSZENIE.md`.
>
> **VitaUp, 11 grudnia 2026 (wieczór):** nowy wygląd z mocno wyeksponowaną motywacją na `release/vitaup` (cache `zds-v94`), wydanie TestFlight 12. Szczegóły: sekcja 7 przekazania.

Aktualizacja: 2026-12-07 · ostatni commit funkcji: `1ad1ea1` · cache service workera: `zds-v70`

## Działa (na main, opublikowane na GitHub Pages)

- Dziennik dnia: 5 posiłków z oceną zgodności z zaleceniami, zdjęcia posiłków, woda (kapsułka), napoje, aktywność ze spalonymi kcal, pasek „do następnego posiłku”, dźwięk pory posiłku, uzupełnianie dni wstecz z kalendarza.
- Plan tygodnia i miesiąca, lista zakupów, spiżarnia, propozycje dań między rodzicem i dzieckiem.
- Przepisy: 140 (122 „ubogoenergetyczne” z 19.11, 18 z niskim IG z 03.12), tryb gotowania krok po kroku z minutnikiem, filtr diety, sortowanie po IG/kcal/czasie, własne przepisy rodziny.
- Sprawdź: wyszukiwarka produktów według zasad dietetyka (odmiany słów, „zależy od rodzaju”).
- Rodzina: logowanie e-mail + hasło (zapamiętane na telefonie), rodzina z kodem zaproszenia, synchronizacja dni i wspólnych danych (`family_data`), automatyczna synchronizacja co minutę.
- Tryb rodzica (PIN), podgląd profilu dziecka, telefon dziecka (zablokowany profil), „Dania dla mnie” z prośbami dziecka o danie.
- Monetki motywacyjne z regułami rodzica, czat rodzinny, kopie zapasowe (plik i baza), raport XLSX na maila, statystyki, 9 motywów kolorystycznych, godziny posiłków ustawiane przez rodzica, sekcja „Info od lekarza – dieta”.

## Wymaga działania właściciela

- Supabase: czy uruchomiono `supabase/migracja-3-kopie-zapasowe.sql` (kopie w bazie).
- Wgranie pliku z notatkami od lekarza w aplikacji (plik nie jest w repo).
- Ustawienie „Mój profil na tym telefonie” na każdym telefonie.

## Niesprawdzone

- Na prawdziwym iPhonie: klawiatura w czacie, pola godzin, cały przepływ próśb o danie między dwoma telefonami, kopie w bazie.

## Kierunek

- W przeglądzie na osobnych gałęziach: ZDS-010–013 (pomiary, OCR, notatki, dane rodzica). Cache gałęzi ZDS-013: `zds-v74`.
- Przygotowanie do App Store: `docs/APPSTORE_ROADMAP.md`.

## VitaUp · demo rodzinne

Gałąź `demo/zds-rodzina-qr` zawiera ZDS-010–013, konta testowe i odseparowany backend. Przełącznik PL / EN zapisuje język na urządzeniu. Cache `zds-v78`. VitaUp to nazwa nowej aplikacji na iPhone’a. Docelowa wersja rodzinna ma korzystać z tych samych kont, profili i bazy co ZDS po sprawdzeniu zgodności. Testy lokalne przeszły. Publikacja na Vercel jest zablokowana przez uprawnienia zespołu (HTTP 403). Opis uruchomienia i konfiguracji znajduje się w `docs/DEMO_RODZINA.md`.

## VitaUp na iOS

Gałąź `release/vitaup`, nazwa **VitaUp**, identyfikator `pl.knoflow.vitaup` do potwierdzenia w zespole Apple. Pierwsza wersja rodzinna odczytuje istniejące dzienniki, profile i dane dostępne w zależności od roli. Transport blokuje zapisy. Projekt iOS otrzymuje pakiet przez `npm run ios:prepare`. Produkcyjnej bazy nie modyfikowano. Podpis, kompilacja Xcode i fizyczny iPhone wymagają oddzielnej weryfikacji. Zobacz `docs/VITAUP_IOS.md`.

Kompilację iOS obsługuje GitHub Actions. Rekord VitaUp w App Store Connect istnieje (Bundle ID `pl.knoflow.vitaup`, zespół VTRUKT8729), profil App Store i sekrety w środowisku `vitaup-testflight` są ustawione (8.12). Pierwsza kompilacja w TestFlight: tag `vitaup-testflight-4` (8.12). Instrukcja wydawania i pułapki: `.ai/FROM_CLAUDE.md`, wpis z 8.12. Od 8.12 certyfikat można podać jako parę `.cer` + klucz (`APPLE_DIST_CER_BASE64`, `APPLE_DIST_KEY_BASE64`) bez hasła. Runnery arm64 `macos-26` nie były przydzielane 8.12, dlatego workflow działa na `macos-26-intel` (ten sam obraz i Xcode).

Właściciel wybrał ikonę A/02, brzoskwiniowe jabłko nad falą z napisem VitaUp na turkusowym tle. W `release/vitaup` jest ta ikona iOS (RGB 1024 × 1024), warianty PNG dla PWA oraz jasny i ciemny motyw w nowej palecie. Cache VitaUp `zds-v80`. Testy Node i widoki 390 × 844 w Chromium przeszły. Podgląd Cloud korzysta z przykładowych danych rodzica i dziecka bez zewnętrznych usług. Test na iPhonie i nowy tag TestFlight pozostają po stronie właściciela.

TestFlight `vitaup-testflight-5` (1.0, build 13.1) zawiera ikonę A/02. Dalsza wersja web i iOS z cache `zds-v81` ma jasny motyw na początek, dziennik dziecka po zalogowaniu oraz potwierdzany panel rodzica. Dane prywatne rodzica są pobierane dopiero po otwarciu panelu. Rejestracja używa Auth tego samego projektu ZDS i nie tworzy ani nie nadpisuje profili. Demo działa lokalnie na fikcyjnych danych. Przeszły testy Node oraz Chromium z syntetycznym Auth i odczytem ról. Produkcyjnych operacji rejestracji, dostarczenia e-maila i logowania rodzinnego nie wykonywano.

Cache `zds-v82`: motyw Systemowy jest ponownie domyślny, ciemna paleta ma jaśniejsze powierzchnie, a panel rodzica ma wejście wyłącznie w Ustawieniach i jedno wyjście do dziennika dziecka. Nowe parowanie telefonu przez QR odczytuje dotychczasowe wpisy dziecka. Skrypt `supabase/vitaup/parowanie-dziecka.sql` sprawdzono na odseparowanym PostgreSQL przez PGlite. Wymaga wdrożenia w ZDS oraz próby skanu na iPhonie. Wpisy wprowadza się w dotychczasowym ZDS, a VitaUp odświeża dziennik po powrocie i co minutę, gdy otwarty jest ekran Dziś.


## VitaUp Sport Energy · 2026-12-09

Gałąź `release/vitaup` — nowy ciemny interfejs carbon/volt na podstawie zaakceptowanej planszy. Ekrany Dziś, Posiłki, Move Zone, Hydro, Vita Club, szybkie dodawanie i Więcej; Family Hub zachowuje dotychczasowe sekcje rodzica. PL i istniejące tłumaczenia zachowane; nowe etykiety EN wymagają uzupełnienia. Nowe operacje zapisu dostępne tylko w sesji z fikcyjnymi danymi demo; konto ZDS nadal ma transport odczytu. Nie uruchomiono migracji ani zapisów na produkcji; `main` nietknięty. Cache `zds-v84`. Wymagane CI, weryfikacja układu na iPhonie i nowy tag po akceptacji. Ikony aktywności są wektorowe, nie fotograficzne; ikona instalacji iOS A/02 nie była zmieniana.


## VitaUp Local · 2026-12-09
Tryb samodzielny z osobnym magazynem vitaup.local.v1, bez zapisu do ZDS. Ekran startowy z lokalnym wejściem i logowaniem rodzinnym w stopce. Dodawanie, edycja i usuwanie posiłków, zdjęć (dodawanie/usuwanie), wody, napojów i aktywności, profil, godziny, eksport kopii. Cache v86. Odczyt rodziny zachowany. CI/iPhone wymagają weryfikacji. Import kopii i dokładny plik nowej ikony jeszcze do wykonania.

## VitaUp lokalne kopie i ikona · 2026-12-09
Cache v87. Pełny zestaw zatwierdzonej limonkowo-czarnej ikony, natywny eksport JSON na iOS, import formatu 1 VitaUp/ZDS z wyborem profilu i cofnięciem. Testy Node (w tym quota/izolacja/round-trip) i ios:prepare przechodzą. Brak zmian main, bazy i odczytowego transportu rodzinnego. Dokumentacja zakresu importu i powrotu do wcześniejszego buildu: docs/VITAUP_IOS.md. Xcode/podpis/wysyłkę weryfikuje workflow wydania.


## Osobisty profil: Trening i MOTIVA · 2026-12-26 · zds-v126
Strony `train` (`trening.js`) i `motiva` (`motiva.js`, treść `data/motiva.json`) działają tylko w osobistym profilu dorosłego (`vuOwn()`), po polsku. Dane lokalne dla profilu: `vitaup.train.v1.<id>`, `vitaup.motiva.v1.<id>`, `vitaup.rem.v1.<id>`, `vitaup.tint.<id>`; usuwane razem z kontem. Refleksje nie trafiają do synchronizacji ani kopii rodzinnej. Do sprawdzenia na iPhonie: głos trenera, powiadomienia, muzyka w tle podczas komunikatu.
