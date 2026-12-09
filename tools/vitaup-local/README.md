# Próba VitaUp z lokalnym dziennikiem

Wymagany Node 24. W katalogu głównym wykonaj:

```sh
npm ci
npm test
npm run build
node tools/vitaup-local/server.js /tmp/vitaup-fiction.sqlite
```

Otwórz adres loopback podany przez serwer. Terminal podaje jednorazowe na czas uruchomienia hasła fikcyjnego rodzica i dziecka. W drugim profilu przeglądarki można użyć jednorazowego kodu z panelu rodzica. Używaj wyłącznie syntetycznych wpisów. Serwer przyjmuje połączenia na 127.0.0.1. Adapter i SQLite pozostają poza paczką Capacitor. Zwykła aplikacja korzysta z istniejącego transportu ZDS.

Test mobilny uruchamia własny serwer z bazą w pamięci, wymaga Pythona, Playwright i Chromium. Zatrzymaj poprzedni serwer lub ustaw inny PORT.

```sh
CHROMIUM=/ścieżka/do/chromium python tools/vitaup-local/mobile_test.py
```

Kopia próbna obejmuje dzienniki wszystkich profili rodziny testowej, plan, przepisy, spiżarnię i listę zakupów w formacie aplikacji ZDS 1. SQLite przechowuje także kopie rodzica i stan sprzed odtworzenia. Przywracanie dotyczy lokalnej rodziny, obsługiwanych struktur wpisów (nieobsługiwane sekcje, np. dokumentacja medyczna, powodują odrzucenie pliku) i jednej transakcji. Kopia nie służy do odtwarzania kont Auth, plików Storage ani instalacji Supabase. Nie używaj pliku rodziny produkcyjnej.

Przed włączeniem zapisu na wspólnej bazie trzeba uzgodnić obsługę starszego klienta: ZDS zastępuje cały rekord dnia przy synchronizacji i może nadpisać wpis potwierdzony przez nowego klienta. Potrzebne są testy z oboma protokołami na kopii schematu oraz weryfikacja uprawnień i parowania w iOS.

Na gałęzi roboczej GitHub Actions instaluje dodatkowo jednorazową kopię aplikacji symulatora, ładuje lokalny serwer i sprawdza dodanie posiłku i odczyt po przeładowaniu w WKWebView. Skrypt testowy podstawia treść okna wprowadzania i używa fikcyjnej sesji dziecka. Zwykła paczka iOS nie zawiera skryptu ani lokalnego adresu serwera.
