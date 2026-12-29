# VitaUp — zgłoszenie do App Store, komplet materiałów

Stan: 29 grudnia 2026, aktualizacja 1.5 (sekcja „Aktualizacja 1.5” poniżej jest aktualna; dalsze sekcje opisują pierwsze zgłoszenie 1.0 i zostają jako źródło odpowiedzi do ankiet).

Materiały: teksty w `fastlane/metadata`, zrzuty w `fastlane/screenshots`, polityka w [VITAUP_PRIVACY.md](VITAUP_PRIVACY.md), wsparcie w [WSPARCIE.md](WSPARCIE.md).

## Aktualizacja 1.5

1. Sprawdź na iPhonie build z TestFlight, który ma trafić do sklepu. Jego numer wpisuje się w `fastlane/build.txt`.
2. Teksty PL i EN są w `fastlane/metadata`, a 10 zrzutów na język w `fastlane/screenshots` (`npm run appstore:zrzuty`).
3. Gałąź `karta-sklepu-sprawdz` tylko sprawdza kartę, `karta-sklepu-wyslij` zapisuje ją w App Store Connect, `karta-sklepu-zglos` zgłasza do recenzji. Dwie ostatnie uruchamia się po zgodzie właściciela.
4. Deklaracja prywatności bez zmian: plan treningów, samopoczucie, Rozwój, MOTIVA i sen nie opuszczają telefonu. Przy ankiecie wiekowej sprawdź pytanie o tematy zdrowia i dobrego samopoczucia, bo Rozwój pyta o nastrój.
5. Rodzina konta testowego musi mieć profil dorosłego przypisany do tego konta, bo bez niego recenzent nie zobaczy części „Mój profil”.

## 1. Gotowe w repozytorium

| Element | Gdzie | Uwaga |
| --- | --- | --- |
| Teksty karty sklepu PL i EN | `fastlane/metadata/{pl,en-US}` | Nazwa, podtytuł, opis, słowa kluczowe, tekst promocyjny, nowości |
| Zrzuty 1290 × 2796 (iPhone 6,9") | `fastlane/screenshots/{pl,en-US}` | 7 ekranów w wyglądzie Soft Pro z podpisami PL/EN, wyłącznie dane fikcyjne (profil „Alex”); odtwarza je `npm run appstore:zrzuty` (Python Playwright + Chrome) |
| Uwagi dla recenzenta (po angielsku) | `fastlane/metadata/review_information/notes.txt` | Tłumaczenie w sekcji 7 |
| Usuwanie konta w aplikacji | Ustawienia → „Konto i dane” | Kod gotowy; funkcja `vitaup_delete_account` jest w bazie i 12.12 usunęła testową rodzinę poprawnie (przycisk w aplikacji do ponownego sprawdzenia na buildzie 18) |
| Ikona aplikacji | `ios/App/App/Assets.xcassets/AppIcon.appiconset` | Logo wersja 1: jabłko w wklęsłym gnieździe, szara obwódka w kształcie maski iOS; 1024 × 1024 RGB bez przezroczystości |
| Strona wsparcia i polityka prywatności | `docs/WSPARCIE.md`, `docs/VITAUP_PRIVACY.md` | Adresy w sekcji 3 |
| Gotowe strony WWW (prywatność, wsparcie, strona główna) | `strony/`, generator `npm run strony` | Czekają na wdrożenie, patrz sekcja 10 |
| Zgodność eksportowa | `ios/App/App/Info.plist` | `ITSAppUsesNonExemptEncryption = false`, więc Apple nie zapyta o szyfrowanie |
| Tylko iPhone | `project.pbxproj` | `TARGETED_DEVICE_FAMILY = 1`, dzięki czemu nie trzeba zrzutów iPada 13" |
| Automat wysyłki karty | `.github/workflows/vitaup-appstore-metadata.yml` | Sekcja 8 |

## 2. Czego nie da się zrobić z repozytorium

1. ~~**Wgrać funkcję usuwania konta do Supabase.**~~ Zrobione 12.12 (funkcja działa w bazie). Zostaje tylko sprawdzenie przycisku na buildzie 18. Otwórz SQL Editor i uruchom `supabase/vitaup/usuwanie-konta.sql` jako właściciel bazy (funkcja kasuje wiersz w `auth.users`, więc musi należeć do roli `postgres`). Najpierw sprawdź ją na testowej rodzinie: załóż konto testowe, dodaj dzień i pomiar, usuń konto w aplikacji i potwierdź w tabelach `members`, `day_logs`, `families`, że zniknęły właściwe wiersze. Bez tej funkcji przycisk w aplikacji pokaże komunikat o kontakcie mailowym, a **Apple odrzuci zgłoszenie z wytycznej 5.1.1(v)**, bo aplikacja pozwala założyć konto.
2. **Utworzyć konto testowe dla recenzenta** w Supabase (Authentication → Add user → Auto Confirm) z fikcyjną rodziną i danymi. Repozytorium jest publiczne, więc danych nie wpisuj do plików: dodaj je jako sekrety w GitHub → Settings → Secrets and variables → Actions: `ASC_DEMO_USER`, `ASC_DEMO_PASSWORD` i `ASC_REVIEW_PHONE` (Twój numer kontaktowy). Automat podstawia je przy wysyłce i nic nie zapisuje w repozytorium.
3. **Wysłać build z nowym wyglądem do TestFlight** (tag `vitaup-testflight-18` na gałęzi `release/vitaup`) i sprawdzić go na fizycznym iPhonie, zwłaszcza usuwanie konta, parowanie QR, zdjęcie posiłku i klawiaturę.
4. **Wypełnić deklarację prywatności i kategorię wiekową** w App Store Connect — gotowe odpowiedzi w sekcjach 5 i 6. Tych dwóch ankiet nie wysyła żaden automat.
5. **Konto recenzenta musi mieć potwierdzony e-mail** (Auto Confirm), bo domyślny serwer pocztowy Supabase wysyła potwierdzenia tylko do członków zespołu; rejestracja nowych kont jest włączona.
6. **Zgłosić aplikację do recenzji.** Automat z sekcji 8 zapisuje tylko kartę sklepu i nigdy nie wysyła zgłoszenia.

### Ankieta wiekowa — pytania o pieniądze i nagrody

- Hazard, symulowany hazard, loterie, konkursy z nagrodami: **Nie / Brak**. Aplikacja niczego nie losuje, nie organizuje konkursów i nie wypłaca nagród.
- Zakupy w aplikacji, płatności: **Brak**.
- Monety opisuj jako licznik postępów; nagrody ustalają i finansują rodzice poza aplikacją (opis w karcie, notatki dla recenzenta, `docs/WSPARCIE.md` → „Zasady korzystania”).

## 3. Informacje o aplikacji (App Information)

| Pole | Wartość |
| --- | --- |
| Nazwa | VitaUp |
| Podtytuł | Posiłki, ruch, woda i sen (EN: Meals, movement, water, sleep) |
| Język główny | polski; druga wersja: angielski (U.S.) |
| Bundle ID | `pl.knoflow.vitaup` |
| Kategoria główna | Zdrowie i fitness |
| Kategoria dodatkowa | Styl życia |
| Prawa autorskie | 2026 Tomasz Kmiecik |
| Polityka prywatności | `https://github.com/Auriol-kno/ZdrowieDietaSport/blob/release/vitaup/docs/VITAUP_PRIVACY.md` |
| Adres wsparcia | `https://github.com/Auriol-kno/ZdrowieDietaSport/blob/release/vitaup/docs/WSPARCIE.md` |
| Cena | Darmowa, bez zakupów w aplikacji |
| Umowa licencyjna | standardowa EULA Apple |
| Kategoria „Dla dzieci” | **nie włączać** — ma osobne, ostrzejsze wymagania (m.in. zakaz zewnętrznych linków i bramka rodzicielska) |
| Udostępnianie | wszystkie kraje albo sama Polska; przy całym świecie karta EN jest wymagana i jest gotowa |

## 4. Wersja 1.0

Teksty bierz z `fastlane/metadata` — są w limitach Apple (nazwa 6/30, podtytuł 25/30, słowa kluczowe 98/100, tekst promocyjny 133/170; EN: 29/30, 96/100, 131/170). Zrzuty: 7 plików 1290 × 2796 z katalogu `fastlane/screenshots/pl` (EN: te same ekrany z angielskimi podpisami w `en-US`). Apple przeskaluje je na mniejsze iPhone'y. Wydanie: ręczne po zatwierdzeniu, żeby mieć kontrolę nad datą.

## 5. Deklaracja prywatności (App Privacy)

Zasada Apple: „zbieranie” to dane opuszczające urządzenie. **W trybie lokalnym VitaUp nie zbiera niczego** — deklaracja opisuje wyłącznie opcjonalne konto rodzinne.

Na pytanie wstępne odpowiedz **Tak, zbieramy dane**. Dalej zaznacz cztery grupy, każdą z celem **Funkcjonalność aplikacji**, powiązaniem **Tak, powiązane z tożsamością** i śledzeniem **Nie**:

| Grupa | Typ danych | Co to w VitaUp |
| --- | --- | --- |
| Dane kontaktowe | Adres e-mail | Logowanie do konta rodzinnego |
| Identyfikatory | Identyfikator użytkownika | Konto i profil w rodzinie |
| Zdrowie i fitness | Zdrowie oraz Fitness | Posiłki, woda, minuty ruchu, pomiary (waga) |
| Treści użytkownika | Zdjęcia lub wideo, Inne treści użytkownika | Zdjęcie posiłku, wiadomości i notatki rodzinne |

Na pozostałe typy (lokalizacja, kontakty, historia przeglądania, dane o użyciu, diagnostyka, dane finansowe, reklamy) odpowiedz **nie zbieramy**. Nie zaznaczaj żadnego celu reklamowego ani analitycznego — aplikacja nie ma reklam, SDK reklamowych ani analityki.

Na pytanie o śledzenie (App Tracking Transparency) odpowiedz **Nie**. Aplikacja nie prosi o zgodę na śledzenie i nie używa IDFA.

## 6. Kategoria wiekowa

Apple zmienił ankietę w 2026 roku (poziomy 4+, 9+, 13+, 16+, 18+ i nowe pytania o sterowanie w aplikacji, możliwości, tematy medyczne i zdrowotne, przemoc oraz media społecznościowe). Odpowiadaj na realne pytania na ekranie; poniżej są odpowiedzi dla VitaUp:

- Przemoc, treści seksualne, nagość, wulgaryzmy, horror, alkohol, tytoń, narkotyki: **brak**.
- Hazard i zakłady: **nie**. Monetki to licznik motywacji ustalany w rodzinie, bez wpłat, wypłat i losowości.
- Konkursy: **nie**.
- Zakupy w aplikacji i reklamy: **nie**.
- Nieograniczony dostęp do internetu: **nie**. Aplikacja pokazuje własne ekrany z pakietu, nie ma przeglądarki.
- Udostępnianie lokalizacji: **nie**. Aplikacja nie zbiera i nie udostępnia lokalizacji.
- Kontrola rodzicielska w aplikacji: **tak**. Tryb rodzica włącza się PIN-em i daje podgląd dziennika dziecka oraz zasady motywacji.
- Tematy medyczne lub zdrowotne: **tak, łagodne**. Aplikacja dotyczy odżywiania i aktywności, ale nie podaje zaleceń leczniczych, nie stawia diagnoz i mówi o tym wprost w opisie.

- Funkcje społecznościowe, czat, wiadomości, treści od innych użytkowników: **brak**. Czat rodzinny został wyłączony w wydaniu 1.0 (decyzja z 11.12), więc w VitaUp nie da się wysłać ani odebrać wiadomości. Dzięki temu aplikacja zostaje w kategorii **4+** i nie dostaje oznaczenia „Social Media”.

Spodziewana kategoria: **4+**. Nie włączaj kategorii „Dla dzieci” — ma osobne, ostrzejsze wymagania. Jeśli czat wróci w kolejnym wydaniu, trzeba ponownie przejść ankietę i liczyć się z 13+.

## 7. Uwagi dla recenzenta — tłumaczenie

Wersja wysyłana do Apple jest po angielsku w `fastlane/metadata/review_information/notes.txt`. Po polsku mówi: aplikacji nie trzeba logować, bo na pierwszym ekranie wybiera się profil i imię, a cały dziennik działa lokalnie; konto testowe otwiera opcjonalne funkcje rodzinne na danych fikcyjnych; monetki nie są pieniędzmi i nie ma płatności; aparat służy tylko do skanowania kodu QR, a zdjęcie posiłku jest opcjonalne; konto usuwa się w Ustawieniach → „Konto i dane”; nie ma reklam, śledzenia ani analityki; aplikacja nie stawia diagnoz i nie zastępuje lekarza.

## 8. Automat wysyłający kartę sklepu

W GitHubie: **Actions → „VitaUp — karta App Store” → Run workflow**.

- `tryb: sprawdz` — tylko weryfikacja, nic nie zapisuje w App Store Connect. Zacznij od tego.
- `tryb: wyslij` — zapisuje teksty i zrzuty w wersji podanej w polu `wersja`.

Automat korzysta z tych samych sekretów ASC, co wysyłka do TestFlight, a dane recenzenta bierze z sekretów `ASC_DEMO_USER`, `ASC_DEMO_PASSWORD` i `ASC_REVIEW_PHONE`. Nigdy nie wysyła builda i nigdy nie zgłasza aplikacji do recenzji. Odmówi startu, dopóki brakuje któregoś z tych sekretów.

## 9. Kolejność

1. Uruchom `supabase/vitaup/usuwanie-konta.sql` i przetestuj usuwanie konta na testowej rodzinie.
2. Zdecyduj o czacie (sekcja 6) i jeśli wybierasz wariant 2, zleć wyłączenie go przed buildem.
3. Utwórz tag `vitaup-testflight-12`, sprawdź build na iPhonie.
4. Uzupełnij `review_information` i uruchom automat w trybie `sprawdz`, potem `wyslij`.
5. Wypełnij deklarację prywatności i kategorię wiekową (sekcje 5 i 6).
6. Wybierz build w wersji 1.0, przejrzyj kartę i zgłoś do recenzji.

## 10. Ładniejsze adresy stron (opcjonalne)

W `strony/` są gotowe statyczne strony: `index.html`, `prywatnosc.html`, `wsparcie.html`, `s.css`. Treść pochodzi z tych samych plików Markdown co w repo, więc po zmianie polityki wystarczy `npm run strony`.

Wdrożenie na Vercel nie powiodło się z tej sesji: konto Vercel podłączone do Claude dostało `403 — You don't have permission to create a project`. Żeby je wdrożyć:

1. W panelu Vercel (zespół `kno-flow`) utwórz pusty projekt o nazwie `vitaup` albo lokalnie uruchom `npx vercel --scope kno-flow deploy strony --target production`.
2. Po wdrożeniu podmień dwa adresy w `fastlane/metadata/pl/` i `fastlane/metadata/en-US/` (`support_url.txt`, `privacy_url.txt`) na `https://<domena>/wsparcie.html` i `https://<domena>/prywatnosc.html`, a potem uruchom automat z sekcji 8.

Dopóki tego nie zrobisz, obowiązują adresy GitHub z sekcji 3 — Apple je akceptuje.

Źródła Apple: [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), [usuwanie konta 5.1.1(v)](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/), [deklaracja prywatności](https://developer.apple.com/app-store/app-privacy-details/), [wymiary zrzutów](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications), [zmiany kategorii wiekowej](https://developer.apple.com/news/?id=ks775ehf).
