# VitaUp — przygotowanie karty App Store

> **11 grudnia 2026, wieczór:** komplet materiałów zgłoszeniowych jest w [VITAUP_APPSTORE_ZGLOSZENIE.md](VITAUP_APPSTORE_ZGLOSZENIE.md) — teksty w `fastlane/metadata`, zrzuty 1290 × 2796 w `fastlane/screenshots`, gotowe odpowiedzi do deklaracji prywatności i kategorii wiekowej, automat wysyłki karty. Usuwanie konta jest wdrożone w aplikacji i czeka na uruchomienie `supabase/vitaup/usuwanie-konta.sql`. Ten plik zostaje jako historia wcześniejszych ustaleń.

> **Aktualizacja 11 grudnia 2026:** [polityka prywatności](VITAUP_PRIVACY.md) i jej strona w aplikacji są na `release/vitaup` po tagu 11. Publiczny adres do App Store Connect: https://github.com/Auriol-kno/ZdrowieDietaSport/blob/release/vitaup/docs/VITAUP_PRIVACY.md. Przed zgłoszeniem nadal trzeba wdrożyć usunięcie konta, potwierdzić podstawę dla danych zdrowotnych, retencję i pozostałe punkty poniżej. Stan całości: [przekazanie](VITAUP_HANDOFF_2026-12-11.md).

Stan: 10 grudnia 2026. Ta gałąź służy testom wewnętrznym. Wysłanie IPA do TestFlight nie publikuje aplikacji w App Store.

## Propozycja polskich tekstów

- Nazwa: **VitaUp**
- Podtytuł: **Nawyki, ruch i posiłki**
- Opis: **VitaUp pomaga zapisywać posiłki, wodę i aktywność w codziennym rytmie. Zobacz postępy w kalendarzu i zdobywaj umowne monetki za cele. Zacznij bez konta z danymi na swoim urządzeniu albo połącz profil z rodzinną bazą ZDS. Rodzic może przeglądać dziennik i ustalać zasady motywacji. Monetki są elementem aplikacji, nie pieniędzmi do wypłaty. Plan żywienia ustalany przez specjalistę pozostaje pod opieką rodziny; aplikacja nie stawia diagnoz.**
- Słowa kluczowe (do sprawdzenia limitu w App Store Connect): `nawyki,zdrowie,posiłki,woda,ruch,kalendarz,rodzina`
- Uwagi dla recenzenta: **Na ekranie startowym można utworzyć lokalny profil. Zalogowanie do przykładowego konta rodzinnego nie jest konieczne do oceny podstawowego dziennika. Tryb demo korzysta z fikcyjnych danych. Aparat służy do skanu jednorazowego kodu QR parującego telefon dziecka. Monetki nie są walutą.**

## Warunki przed zgłoszeniem do recenzji

1. Link w aplikacji i publiczny tekst są gotowe. **Wprowadzić adres do App Store Connect**; po wdrożeniu usuwania konta i ustaleniu retencji zaktualizować tekst polityki przed zgłoszeniem do recenzji.
2. Udostępnić w ustawieniach konta skuteczny proces usunięcia konta ZDS i danych, uwzględniający powiązania rodzinne. Samo wylogowanie i usunięcie lokalnych danych nie spełniają tego wymogu. Przetestować pełny proces przed zgłoszeniem.
3. Uzupełnić deklarację prywatności App Store Connect zgodnie z rzeczywistymi przepływami danych (w tym dane zdrowotne/fitness, identyfikatory konta, zdjęcia, wiadomości). Potwierdzić z właścicielem i administratorem ZDS politykę retencji.
4. Wypełnić ankietę kategorii wiekowej i rozważyć konfigurację Kids Category dopiero po analizie jej szczególnych ograniczeń; zadeklarować rzeczywiste funkcje rodzica i dziecka.
5. Przygotować zrzuty **z aplikacji na odpowiednim symulatorze/urządzeniu** w wymaganych rozdzielczościach. Zrzuty 390 × 844 w `docs/vitaup-preview` służą ocenie projektu, nie są gotowymi plikami karty sklepu. W zrzutach używać tylko fikcyjnych danych.
6. Zweryfikować na fizycznym iPhonie lokalny plik dziennika, eksport/import, parowanie QR, uprawnienia kont, konflikty synchronizacji i przywracanie danych. Dopiero po tych próbach przygotować konto recenzenta lub udokumentowany tryb demo.

Źródła Apple: [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), [usuwanie konta](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/), [deklaracja prywatności](https://developer.apple.com/app-store/app-privacy-details/), [wymiary zrzutów](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications).
