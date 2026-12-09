# VitaUp Sport Energy — odbiór wersji

Zakres: tylko `release/vitaup`; nie scalać do `main`, nie uruchamiać migracji produkcyjnych ani nie włączać zapisu do ZDS. Poprzedni kod iOS, podpis i bundle ID `pl.knoflow.vitaup` zachowane. Nowy wygląd jest domyślny; pozostałe motywy są dostępne w Ustawieniach.

## Test na iPhonie

1. Otwórz demo bez logowania: sprawdź stronę Dziś, 7-dniowy wybór daty, Posiłki, środkowy przycisk Dodaj, Ruch, Więcej, Hydro i Vita Club.
2. Zapisz przykładowy posiłek (nazwa, czas, opcjonalne zdjęcie), aktywność (kafelek lub własna nazwa, czas, godzina) oraz wodę/napój. Sprawdź podsumowania i zmianę dnia. Demo działa tylko w pamięci sesji i nie wysyła wpisów do bazy.
3. Wyjdź z demo, zaloguj się kontem ZDS. Porównaj dziennik i daty z webowym ZDS. Akcje mutujące są niedostępne — transport odczytu niezmieniony. W Ustawieniach przejdź do panelu rodzica, sprawdź profile, raporty i powrót do widoku dziecka.
4. Sprawdź mały ekran, duży tekst, tryb jasny, systemowy, offline, powrót po wylogowaniu i brak zapisu do produkcji.
5. Po pozytywnych testach CI właściciel zatwierdza tag `vitaup-testflight-<kolejny>` na `release/vitaup` według `docs/VITAUP_IOS.md`. Nie publikować do App Store.

Niezaimplementowane w tej iteracji: produkcyjny zapis dziennika, nowe serwerowe reguły odznak, fotograficzne kafelki, nowa ikona instalacji, pełne tłumaczenie nowych etykiet EN. Odznaki demonstracyjne są lokalnym odczytem istniejącej historii; dotychczasowych zasad monetek nie zmieniono.
