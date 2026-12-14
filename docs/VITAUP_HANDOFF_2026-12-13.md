# VitaUp 1.1 – przekazanie, 13 grudnia 2026

Zastępuje `docs/VITAUP_HANDOFF_2026-12-11.md` w zakresie bieżącego stanu. Starsze przekazanie pozostaje historią.

Gałąź: `feat/vitaup-1-1` (od `release/vitaup`, commit bazowy `999b1f1`).
Wersja: `MARKETING_VERSION = 1.1`, numer kompilacji nadaje GitHub Actions. Cache service workera: `zds-v112`.
`main` nadal jest osobną, działającą PWA ZDS – bez zmian.

## 1. Co zostało zrobione (lista z 13 grudnia)

| # | Zamówienie | Gdzie |
|---|---|---|
| 1 | „Nie wylogowuj mnie na tym telefonie” przy logowaniu; błąd sieci nie kasuje sesji | `sync.js`, `vitaup-data.js`, `vitaup.js` (`vuOffline`, `vuAuthFatal`) |
| 2 | Licznik: zatrzymanie, dźwięk główny wybierany w ustawieniach, ekran bez wygaszania | `vitaup.js` (`vuSoundCard`, `vuBeep`, `vuWakeLock`) |
| 3 | Okrągły kapsel „+ Dodaj posiłek” przy porze posiłku (10 min przed i po, znika po dodaniu, zamykany iksem) | `vitaup.js` (`vuMealBubble`), `styles.css` (`.vu-cap`, `.vu-bubble`) |
| 4 | Kilka dań w jednym posiłku | `vitaup.js` (`vuDishRows`) |
| 5 | Podpowiedzi nazw dań podczas pisania | `vitaup.js` (`vuDishList`, `vuDishNames`) |
| 6 | Budzik w panelu snu | `vitaup.js` (`vuAlarmCard`), `ios/App/App/CapacitorView.swift` (wtyczka `VitaUpAlarm`) |
| 7 | Plan na dziś i dwa dni do przodu, wybór dania z bazy | `vitaup.js` (`vuPlan`, `vuDishPicker`) |
| 8 | Propozycje dań dziecka i akceptacja rodzica | `vitaup.js` (`vuProposes`, `plan-accept`) |
| 9 | Edytowalna baza potraw rodzica | `vitaup.js` (`vuDishBaseCard`), `supabase/vitaup/baza-potraw.sql` |
| 10 | Zakres dat raportu i statystyk | `vitaup.js` (`vuRangeCard`, `vuSetRange`), `stats.js`, `report.js` |
| 11 | Rozliczenie nagrody w dowolnej kwocie (część zamiast całości) | `vitaup.js` (`vuPayOut`, formularz `payout`) |
| 12 | Panel rodzica w nowym wyglądzie; „Dziś” u rodzica to widok VitaUp, nie stary ZDS | `app.js` (mapa `views`), `vitaup.js` (`vu-parent`), `styles.css` |

## 2. Baza danych

Do uruchomienia w Supabase przez właściciela, w tej kolejności:

1. `supabase/vitaup/usuwanie-konta.sql` – wymagane przez Apple (5.1.1(v)), jeszcze nieuruchomione.
2. `supabase/vitaup/baza-potraw.sql` – nowa funkcja `vitaup_write_recipes` dla edytowalnej bazy potraw (tylko rodzic).

Do czasu uruchomienia drugiej funkcji baza potraw działa lokalnie i w trybie demo, a zapis rodzica zgłasza błąd synchronizacji. Reszta aplikacji działa normalnie.

## 3. Wydanie

Gałąź `feat/vitaup-1-1` scalona do `release/vitaup` z dopiskiem `[testflight-23]` w opisie commita sama tworzy tag `vitaup-testflight-23` i uruchamia wysyłkę do TestFlight (job `tag-testflight` w `.github/workflows/vitaup-ios.yml`, teraz z numerem czytanym z opisu commita). Tag można też założyć ręcznie w GitHub Releases.

## 4. Co sprawdzono

- `npm test` – komplet testów Node, w tym nowe: zakres dat, rozliczenie częściowe, plan na trzy dni, baza potraw, kapsel posiłku, dźwięk i budzik.
- Chromium 430 × 932: przejście przez plan (wybór dania z bazy, własne danie na jutro), kapsel przy porze posiłku, kilka dań w posiłku – bez błędów w konsoli.
- `npm run build`, `npm run ios:sync` – pakiet iOS aktualny.

## 5. Co pozostaje po stronie właściciela

- Dwa skrypty SQL z punktu 2.
- Test na iPhonie (TestFlight 23): logowanie z zapamiętaniem, dźwięk licznika, budzik snu, kapsel posiłku, panel rodzica.
- Materiały App Store z `docs/VITAUP_APPSTORE_ZGLOSZENIE.md`: konto dla recenzenta, ankieta prywatności i wieku, zrzuty ekranu.

## 6. Poprawki po teście na iPhonie (wydanie 24, cache `zds-v113`)

| Zgłoszenie | Co zmieniono |
|---|---|
| Podpowiedzi dań pokazywały się w pasku klawiatury, nie pod polem | Własna lista `.vu-sugg` rysowana pod polem (`vuSuggShow`, `vuSuggPick`); `<datalist>` usunięty, bo iOS pokazuje go tylko nad klawiaturą |
| Rodzic nie mógł ułożyć planu na dniach kalendarza | Zakładka „Plan” u rodzica to teraz edytor VitaUp (`vitaupPlanTab`) z dniami Dziś/Jutro/Pojutrze i polem „Inny dzień z kalendarza” (do 120 dni); zapis przez `vitaup_write_plan` dozwolony dla rodzica |
| Rodzic nie mógł dodawać i edytować pomiarów | Odblokowane akcje `measure-add`, `measure-edit`, `measure-delete`, `measure-cancel`, `measure-photo` i formularz `.measure-form` w `vitaupLimit` |
| Brak tworzenia własnego dania do przepisów | Karta „Baza potraw” jest teraz także na ekranie planu (rodzic, tryb lokalny i demo), nie tylko w panelu rodzica |
| „Zaproponuj danie” nie reagowało | Wybór dania otwiera się w karcie tego posiłku (wcześniej na dole strony, poza ekranem) i strona przewija się do niego (`vuShowPick`) |
| Brak propozycji dania na kolejny dzień z poziomu Posiłków | Przy każdym posiłku przycisk „Zaproponuj na jutro” (`data-vu="propose"`) otwiera plan na jutro z wybranym posiłkiem |

## 7. Przypomnienie o porze posiłku i karta App Store (wydanie 25, cache `zds-v114`, 14.12)

- Przypomnienie o porze posiłku jest **domyślnie włączone**. Przy otwartej aplikacji gra wybrany sygnał (`vuMealCheck` sprawdza zegar co 30 s i odzywa się raz na posiłek, tylko gdy posiłek nie jest jeszcze zapisany). Gdy telefon jest zablokowany, powiadomienie pokazuje iOS — `VitaUpAlarm.setMeals` zakłada po jednym powtarzalnym powiadomieniu na posiłek (identyfikatory `vitaup.meal.<klucz>`), ciche, jeśli wybrano „Bez dźwięku”.
- Ustawienia są w karcie „Przypomnienie o porze posiłku” na ekranie Posiłki: włącznik i cztery dźwięki. Sygnał licznika pozostaje osobnym ustawieniem.
- Powiadomienia przeplanowują się same po zmianie pór posiłków albo ustawień (porównanie podpisu w `vitaupSportRender`).
- Własny plik dźwiękowy w powiadomieniu wymagałby dodania nagrania do pakietu aplikacji — na razie w tle gra domyślny dźwięk iOS.
- Karta App Store: podtytuł „Zdrowe nawyki z motywacją”, tekst promocyjny i pierwsze zdanie opisu mówią wprost, że VitaUp to motywacyjna aplikacja do budowania zdrowych nawyków; ósmy zrzut pokazuje plan posiłków. Teksty i zrzuty są w `fastlane/metadata` i `fastlane/screenshots` (PL i EN).
- Aplikacja jest w App Store od 14.12 w wersji 1.0. Wersję 1.1 zakłada się w App Store Connect; teksty wyśle workflow „VitaUp — karta App Store” (tryb `wyslij`, wersja 1.1), o ile w repo są sekrety `ASC_DEMO_USER`, `ASC_DEMO_PASSWORD` i `ASC_REVIEW_PHONE`. Zgłoszenie do recenzji zostaje decyzją właściciela.
