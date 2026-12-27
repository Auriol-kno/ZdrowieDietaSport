# VitaUp — co jest w aplikacji (stan na 15 grudnia 2026)

Dokument dla agentów i programistów: pełna lista tego, co aplikacja **ma dzisiaj**, gdzie to siedzi w kodzie i czego pilnować przy zmianach. Źródła uzupełniające: `AGENTS.md`, `CLAUDE.md`, `docs/VITAUP_HANDOFF_2026-12-13.md`, `.ai/STATE.md`, `.ai/CHANGELOG.md`.

## 1. Czym jest VitaUp

Motywacyjna aplikacja do budowania zdrowych nawyków dla rodziny: posiłki, ruch, woda i sen w czterech pierścieniach, moneta za każdy udany dzień. Zbudowana z kodu PWA ZDS, wydawana na iOS przez Capacitor.

- Gałąź: `release/vitaup`. **`main` to osobna, działająca PWA ZDS — nigdy nie scalać do niej VitaUp.**
- Wersja: `MARKETING_VERSION = 1.3`, numer kompilacji nadaje GitHub Actions (`run_number.run_attempt`).
- Bundle ID `pl.knoflow.vitaup`, tylko iPhone (`TARGETED_DEVICE_FAMILY = 1`), minimum iOS 16.
- W App Store od 14.12.2026 w wersji 1.0. Wersja 1.1 zgłoszona do recenzji 14.12 z kompilacją 87.1, wydanie ręczne.
- **Po zgłoszeniu wersji Apple zamyka jej „pociąg”:** kolejna kompilacja z tym samym `MARKETING_VERSION` dostaje błąd 90186 („train version is closed”) i 90062. Dalsze prace idą więc jako 1.3 — przy każdym nowym wydaniu po zgłoszeniu podbij `MARKETING_VERSION` i notatki w `fastlane/metadata/*/release_notes.txt`.
- Cache service workera: podbijany przy każdej zmianie plików (`zds-vNN` w `sw.js`).

## 2. Ekrany i funkcje (plik `vitaup.js`, o ile nie napisano inaczej)

**Dziś (`vuHome`)** — powitanie, moneta dnia, seria, cztery pierścienie („Twój dzień” z wagami: posiłki 35%, ruch 25%, woda 20%, sen 20%), skróty do sekcji, wyzwanie tygodnia, podsumowanie tygodnia. Nad kartą dnia pojawia się kapsel pory posiłku.

**Kapsel pory posiłku (`vuMealBubble`)** — limonkowe koło 10 minut przed porą posiłku i 10 minut po niej, znika po zapisaniu posiłku. Rozwija się w formularz: nazwa dania i „Dodaj posiłek”, zamykany iksem w środku koła.

**Posiłki (`vuFood`)** — plan i rzeczywiste wpisy dnia, zdjęcia, edycja i usuwanie wpisu, „Zaplanuj / Zaproponuj na jutro” przy każdym posiłku.

**Dodawanie posiłku (`vuMealForm`)** — kilka dań w jednym posiłku (do ośmiu), podpowiedzi nazw rysowane pod polem (`vuSuggShow`; `<datalist>` nie jest używany, bo iOS pokazuje go tylko nad klawiaturą), godzina, zdjęcie.

**Plan posiłków (`vuPlan` / `vuPlanBody`)** — dziś, jutro, pojutrze, a dla rodzica dowolny dzień z kalendarza (pole „Inny dzień”, do 120 dni). Wybór dania z bazy rodziny albo własna nazwa. Dziecko proponuje (`prop: true`), rodzic akceptuje. Niżej karta „Baza potraw” — rodzic dodaje i usuwa własne dania.

**Ruch, Woda, Sen** — wpisy aktywności, szklanki i napoje, sen z budzikiem (`vuAlarmCard`, powiadomienie iOS `vitaup.wake`). Na ekranie „Mój sen” (od 20.12): karty Poranek i Wieczór, banner „Ciekawostki o śnie” (strona `sleep-facts`, treść `sen-wiedza.js`), karta „Podróż przez noc” i „Wycisz się” (strona `calm`). Wszystko lokalne per profil, bez punktów.

**Licznik treningowy (`vuTimerPage`)** — stoper, timer, interwały, powtórzenia; zatrzymanie, sygnał dźwiękowy z ustawień, ekran nie gaśnie (Screen Wake Lock).

**Dźwięki i przypomnienia (`vuAlerts`)** — rozwijana sekcja w Ustawieniach (zębatka). Karty ustawień otwierają się niezależnie w widoku rodzica, dziecka i lokalnym. Zmiana sygnału odświeża tylko tę sekcję.
- przypomnienie o porze posiłku: **domyślnie włączone**, wyłącznik, cztery dźwięki (dzwonek, gong, piknięcia, bez dźwięku), „Posłuchaj sygnału”;
- osobny sygnał licznika treningowego.
Przy otwartej aplikacji gra wybrany dźwięk (`vuMealCheck`, zegar sprawdzany co 30 s, raz na posiłek, tylko gdy posiłek nie jest zapisany). Przy zablokowanym telefonie powiadomienia iOS zakłada `VitaUpAlarm.setMeals` (identyfikatory `vitaup.meal.<klucz>`), ciche przy wyborze „Bez dźwięku”. Przeplanowanie następuje samo po zmianie pór posiłków albo ustawień (porównanie podpisu w `vitaupSportRender`).

**Klub (`vuClub`)** — poziomy, punkty, kolekcja monet, skarbonka z bonusem tygodnia; rozliczone monety srebrnieją.

**Twój tydzień (`vuProgress`)** — podsumowanie siedmiu dni.

**Dania dla mnie** — przepisy ZDS (`kuchnia.js`) z prośbą o danie (`prosby.js`): dziecko wybiera dzień i posiłek i prosi, rodzic przyjmuje albo odkłada.

**Panel rodzica** — zakładka „Dziś” i przycisk „Dziennik” otwierają dziennik wybranego dziecka lub własny. Rodzic edytuje posiłki, szklanki wody i aktywności także w historii. Karta osobista pozwala wybrać błękit lub popielaty róż lokalnie dla profilu. Dalej, zakładka „Plan” to edytor planu VitaUp, pomiary z dodawaniem i edycją po dniach (`pomiary.js`), raport i statystyki z wyborem zakresu dat (`stats.js`, `report.js`), nagrody z rozliczeniem dowolnej kwoty, baza potraw, kopie zapasowe, usuwanie konta.

## 3. Rzeczy, o które łatwo się potknąć

- **Filtr VitaUp.** `vitaupActions` (lista dozwolonych `data-action`) i `vitaupLimit` ukrywają wszystko, czego nie ma na liście — także formularze bez `data-vu-form`. Dodajesz funkcję z ZDS do VitaUp? Dopisz jej akcje do listy, inaczej użytkownik zobaczy sam tekst bez przycisków.
- **Zapis rodziny.** `vuPersistFamily(kind, before)`: `plan` wolno zapisać członkowi rodziny i rodzicowi, `reward` i `recipes` tylko rodzicowi z `VITAUP_FAMILY_WRITE`. Funkcje bazy: `vitaup_write_day`, `vitaup_write_plan`, `vitaup_write_reward`, `vitaup_write_recipes`, `vitaup_delete_account`.
- **Sesja.** Błąd sieci nigdy nie kasuje sesji (`vuOffline`, `vuAuthFatal`); „Nie wylogowuj mnie na tym telefonie” trzyma token w Keychain, bez zaznaczenia sesja żyje w pamięci.
- **Nowa strona.** Dopisz ją do mapy `pages` w `vitaupSportRender` **i** do białej listy w `vuGo`, inaczej nawigacja po cichu nic nie zrobi.
- **Iksiki i ikony.** Krzyżyki rysuje `vuIcon('close')`, nie znak „×” — znak tekstowy ucieka ze środka przycisku.
- **Service worker.** Każda zmiana plików aplikacji = podbity `CACHE` w `sw.js`.

## 4. Wydawanie

- **TestFlight:** scalenie do `release/vitaup` z dopiskiem `[testflight-NN]` w opisie commita. Job `tag-testflight` czyta numer z opisu, tworzy tag `vitaup-testflight-NN` i uruchamia wysyłkę. Sesje agentów nie mogą wysyłać tagów bezpośrednio (proxy zwraca 403), więc dopisek jest jedyną drogą.
- **Karta App Store:** push gałęzi `karta-sklepu-sprawdz` (sprawdzenie limitów i kompletu zrzutów, bez dotykania App Store Connect), `karta-sklepu-wyslij` (teksty i zrzuty do wersji z `WERSJA`), `karta-sklepu-zglos` (dodatkowo wybór kompilacji z `fastlane/build.txt` i zgłoszenie do recenzji). Gałęzie `karta-sklepu-*` są dopuszczone do środowiska `vitaup-testflight`, w którym leżą sekrety.
- **Teksty i zrzuty:** `fastlane/metadata/{pl,en-US}`, `fastlane/screenshots/{pl,en-US}` (8 zrzutów 1290 × 2796, `npm run appstore:zrzuty`). Dane recenzenta zostają te z App Store Connect, o ile nie ma sekretów `ASC_DEMO_*`.
- **Testy przed wydaniem:** `npm test`, `npm run build`, `npm run ios:sync`, podgląd w Chromium 430 × 932 na danych fikcyjnych.

## Profil osobisty rodzica · VitaUp 1.3 · zds-v120

Ustawienia → Panel rodzica → Mój dzień. Pełna nawigacja VitaUp działa na własnym profilu. Dziennik posiłków, napojów i aktywności używa identyfikatora rodzica w ZDS. Sen i osobisty plan posiłków są lokalne. Plan rodziny pozostaje w zakładce Plan w panelu rodzica. Monety osobiste liczone są według kryteriów rodziny bez ręcznych monet dziecka i rozliczeń pieniężnych. Powrót przez zębatkę.


## Trening i MOTIVA w osobistym profilu · zds-v126 (26.12)

**Trening (`vuTrPage`, `trening.js`)** — plan: rodzaj, dni, godzina, czas. Karta najbliższej sesji na „Mój dzień”. Sesję zalicza aktywność z dziennika: najpierw ten sam rodzaj, potem dowolny ruch od 10 minut. Zmiana planu nie przepisuje historii (pola `from` i `to`). Seria kończy się po dwóch opuszczonych z rzędu. Teksty w `VU_TR_SAY`: druga osoba, bez form rodzaju i bez zawstydzania.

**MOTIVA (`vuMotPage`, `motiva.js`)** — Dzisiaj, Biblioteka, Studio, Moje. Identyfikatorów kart nie przeliczać. Format kopii zgodny z MOTIVA 1.0 (`version: 1`).

**Powiadomienia (`vuPlanAlerts`)** — lista na 14 dni, najwyżej 50. Odświeża się po każdej zmianie i przy otwarciu własnego dnia. O zgodę iOS pytamy dopiero po włączeniu przypomnienia.

## Rozwój: koło, tarcza, „Nie chce mi się”, poziomy (26.12.2026)

- 2026-12-26 · Claude · VitaUp 1.5, wydanie TestFlight 1227, cache `zds-v128`. Nowy moduł `rozwoj.js`. (1) „Mam już konto” najpierw łączy z zapamiętanym kontem (`vitaup-connect`), a formularz logowania pokazuje na pierwszym ekranie dopiero, gdy konta nie ma; przy braku sieci ponowienie stoi w tym samym miejscu. (2) Oba plusy mają tę samą listę: posiłek, ruch, woda, oddech, sen, a szóste miejsce to trening (rodzic) albo skaner (dziecko). (3) „Nie chce mi się”: powody, zdania i najmniejszy krok, osobno dla rodzica i dziecka; `tr-free` uruchamia sesję poza planem. (4) Ruch wybierany na tarczy, własne aktywności na telefonie (`vitaup.acts.v1.<id>`). (5) Osobisty profil rodzica po polsku: dobre słowo i 10 poziomów (do 104 tygodni) zamiast monet i Klubu; liczone z dziennika, na telefonie tylko ostatnio obejrzany poziom (`vitaup.level.v1.<id>`). Angielski interfejs rodzica zostaje przy monetach. (6) Pasek panelu rodzica z „Mój dzień”, prostsze nazwy ekranów, napisy bez skrótu ZDS, zapis minutnika jako ruchu. Bez zmian w bazie. Do sprawdzenia na iPhonie.


## Rozwój w kierunku: 9 tygodni (26.12.2026)

- 2026-12-26 · Claude · VitaUp 1.5, wydanie TestFlight 1228, cache `zds-v129`. Rozwój w osobistym profilu rodzica (`kierunek.js`, tylko polski interfejs). Jeden kierunek na 9 tygodni (6 kierunków, przeszkoda, plan „jeśli, to” z edycją), rano trzy myśli z MOTIVY (bez kart pominiętych i bez wydłużonych wariantów), w dzień jeden krok, wieczorem odpowiedź (bez zaznaczenia z góry; „nie dziś” też zamyka krąg), od niedzieli do wtorku podsumowanie z jedną decyzją, mapa 63 dni, list do siebie, historia kierunków. Piąty krąg w „Twój dzień”; wagi 30/20/15/20/15 dopiero od dnia startu kierunku, starsze dni bez zmian. Karta MOTIVA znika z „Mój dzień”, gdy trwa kierunek (moduł zostaje w „Więcej”). Przypomnienia 7:00 i 20:30 (`vuRem().grow`), bez treści planu na ekranie blokady. Dane tylko na telefonie: `vitaup.kier.v1.<id>`. Bez zmian w bazie i u dziecka. Do sprawdzenia na iPhonie: powiadomienia.


## Płynność i próbny ekran Swift (27.12.2026)

- 2026-12-27 · Claude · VitaUp 1.5, wydanie TestFlight 1229, cache `zds-v130`. (1) Płynność (`plynnosc.js`): przy odświeżeniu tego samego ekranu podmieniane są tylko zmienione elementy (`vuPaint`/`vuMorph`), kręgi dopływają, krótkie przejście między ekranami, stan wciśnięcia i wibracje na iPhonie (wtyczka `VitaUpNative.buzz`; `navigator.vibrate` tam nie działa), bez rozmytych teł w jasnym motywie, szybsza arytmetyka dat (`dayAfter`, `vuTrWd`) i poziomy liczone raz na odświeżenie. (2) Próba: „Mój dzień” w SwiftUI (`ios/App/App/VitaUpNative.swift`), otwierany w „Więcej” tylko na iPhonie i tylko w osobistym profilu rodzica. Swift dostaje gotowy opis ekranu (`vuNatDay`) i odsyła numer akcji, więc zasady i dane zostają w JS. Podgląd na fikcyjnych danych: `-VitaUpDayPreview jasny|ciemny|plus` (tylko Debug), zrzuty robi `vitaup-natywny-podglad.yml`. Stały test podmiany: `node tools/vitaup-plynnosc-preview.cjs` po `npm run build`. Bez zmian w bazie. Do sprawdzenia na iPhonie: wibracje, płynność, otwieranie i zamykanie ekranu Swift.


## Swift domyślnie, budzik, dźwięk, Posiłki (27.12.2026)

- 2026-12-27 · Claude · VitaUp 1.5, wydanie TestFlight 1230, cache `zds-v131`. Po teście właściciela na iPhonie (Swift działa wyraźnie lepiej): (1) „Mój dzień” i „Posiłki” w Swift są domyślne w osobistym profilu rodzica, wyłącznik w „Więcej” (`vitaup.swift.v1`), otwieranie i zamykanie pilnuje `vuNatSync`. (2) W dniu bez treningu nie ma dużej karty z odległym terminem; pod kręgami jest zdanie „Dziś dzień bez treningu” i następny termin (`vuTrRest`). (3) Godzina treningu: zegar z wybierakiem w Swift (`pickTime`), w przeglądarce pole godziny; bez gotowych przycisków. (4) Budzik 15 minut przed treningiem i budzik poranny przez AlarmKit (iOS 26+, dzwoni w trybie cichym), na starszych iOS zwykłe powiadomienie. (5) Dźwięki i głos trenera gra część natywna (`Speaker`), bo WebAudio milkło w trybie cichym i po przerwaniu; sygnał pory posiłku nadal szanuje tryb cichy. Powiadomienia pokazują się też przy otwartej aplikacji. (6) Nowy układ zakładki Posiłki także w wersji zwykłej i u dziecka. Bez zmian w bazie. Do sprawdzenia na iPhonie: budzik, dźwięki, powiadomienia.

