# Rodzinne demo VitaUp

Gałąź `demo/zds-rodzina-qr` uruchamia PWA z odseparowanym API demonstracyjnym. Konto ma login testowy i hasło. Użytkownik wybiera „Tylko ja”, „Moja rodzina” albo dołącza jednorazowym kodem, ważnym przez 24 godziny. Kod wiąże konto z wcześniej dodaną osobą i jej rolą. Wygenerowanie nowego kodu dla tej samej osoby wygasza poprzedni.

Używaj zmyślonych nazw, haseł i pomiarów. API przechowuje skróty haseł z indywidualną solą (scrypt) oraz skróty losowych tokenów sesji. Na HTTPS przeglądarka używa ciasteczka `HttpOnly`, `Secure`, `SameSite=Strict`. Pomiary, notatki, waga ustawiona w profilu i kopie są zwracane wyłącznie rodzicowi. Stan rodziny w przeglądarce pozostaje w pamięci bieżącej karty. Pochodzenie wywołań sprawdza API, a service worker zapisuje zasoby statyczne.

## Uruchomienie lokalne

```sh
npm test
npm start
```

Wejdź na `http://localhost:3000`. Lokalny serwer tworzy odrębny plik w katalogu tymczasowym. Jeśli dane testowe mają przetrwać restart, ustaw `ZDS_DEMO_LOCAL_DB` na nową ścieżkę poza repozytorium. Do podglądu HTTPS przez zaufany reverse proxy można ustawić dokładny `ZDS_DEMO_PUBLIC_ORIGIN` bez końcowego ukośnika. Udostępniony kod QR zawiera adres tej instancji, więc dołączające urządzenie musi mieć do niej dostęp.

## Vercel

1. Użyj dedykowanego projektu `zds-rodzina-demo` w zespole `kno-flow` i gałęzi `demo/zds-rodzina-qr`.
2. Podłącz nowy prywatny Vercel Blob, najlepiej w regionie `fra1`, i powiąż jego token zapisu z nazwą `ZDS_DEMO_BLOB_READ_WRITE_TOKEN` w środowisku tego wdrożenia. API zwróci 503 bez magazynu. W środowisku Vercel lokalny plik jest wyłączony.
3. `vercel.json` ustawia region API, reguły bezpieczeństwa i kopiuje zasoby statyczne do katalogu publikacji. Sprawdź HTTPS, rejestrację, dołączenie na drugim urządzeniu i odczyt danych po zalogowaniu.

Demo ma własne API i magazyn. Migracje Supabase z PR-ów ZDS-010 i ZDS-013 służą osobnej ścieżce rozwoju istniejącej aplikacji. Żadne z tych wdrożeń nie wymaga podania klucza `service_role`.

VitaUp to nazwa nowej aplikacji przewidzianej do TestFlight i App Store. Docelowa wersja rodzinna ma używać istniejących kont, profili i tej samej bazy Supabase co ZDS. Przed włączeniem zapisu trzeba sprawdzić zgodność obu klientów oraz możliwość odtworzenia danych z kopii. Pole `app: "ZdrowieDietaSport"` w pliku kopii jest identyfikatorem formatu 1.

## Zakres weryfikacji przed App Store

Demo ma konta testowe bez poczty, odzyskiwania hasła i natywnego Keychain. OCR uruchamia się na urządzeniu, a rozpoznany materiał wymaga ręcznego potwierdzenia. OCR nie gwarantuje wykrycia każdego identyfikatora. Demo nie przechowuje oryginalnych zdjęć zaleceń. Fizyczny iPhone, instalacja PWA na iOS i natywny proces App Store wymagają osobnej weryfikacji.

## Język

Przełącznik **PL / EN** jest w prawym górnym rogu Ustawień i na ekranie logowania. Wybór zostaje na urządzeniu po przeładowaniu i wylogowaniu. Katalog `data/en.json` zawiera angielskie odpowiedniki interfejsu oraz wbudowanych przepisów i produktów. Wyszukiwanie w EN obsługuje obie wersje nazw. Dane wpisywane przez rodzinę, identyfikatory oraz polskie źródła zasad dietetycznych pozostają w oryginalnej postaci. Zasoby języka angielskiego trafiają do pamięci podręcznej PWA.
