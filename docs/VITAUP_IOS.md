# VitaUp na iOS

VitaUp jest oddzielną aplikacją z projektem iOS w `ios/App/App.xcodeproj`. Przyjęty identyfikator to `pl.knoflow.vitaup`. Trzeba potwierdzić jego dostępność po wybraniu zespołu Apple Developer. Projekt używa Capacitor 9 i wymaga Node 24, Xcode z aktualnym SDK oraz iOS 16 lub nowszego na urządzeniu.

## Złożenie aplikacji i test na iPhonie

`npm start` serwuje lokalny pakiet VitaUp. Bez zmiennych Supabase ekran logowania nie połączy się z bazą.

```sh
npm ci
npm test
npm run ios:prepare
open ios/App/App.xcodeproj
```

`ios:prepare` odczytuje publiczny adres i klucz anon z konfiguracji śledzonej na `origin/main`, pakuje lokalny SDK Supabase i kopiuje zasoby iOS. Wykonanie polecenia nie łączy się z bazą. Dla niezależnego projektu testowego można podać `VITAUP_SUPABASE_URL` i `VITAUP_SUPABASE_PUBLIC_KEY` oraz wykonać `npm run ios:sync`. Skrypt odrzuca klucze z uprawnieniami serwisowymi. W paczce iOS nie ma demo, a istniejący ZDS nadal używa własnej konfiguracji.

W Xcode wybierz schemat **VitaUp** i zespół w **Signing & Capabilities**. Uruchom aplikację na iPhonie, następnie zarchiwizuj z ustawieniem **Any iOS Device**. Przesłanie do TestFlight wymaga powiązanego rekordu VitaUp w App Store Connect, podpisu i konta Apple Developer. Pierwszą kompilację przeznacz do wewnętrznych testów. Wyeksportowane środowisko projektu nie zawiera podpisu ani danych Apple.

## Odbiór danych istniejącej rodziny

1. Na każdym używanym urządzeniu ZDS zsynchronizuj wpisy i zapisz kopię w formacie 1. Porównaj stan kopii z dziennikiem, zdjęciami i notatkami na telefonie. Test przywracania wykonaj na odizolowanych danych.
2. Zaloguj się do VitaUp tym samym kontem e-mail. Aplikacja odczyta istniejące przypisanie konta z `members`, zachowując identyfikatory rodziny i profilu. Profil dziecka bez przypisanego konta jest widoczny rodzicowi. Przy wprowadzaniu konta dla dziecka trzeba zachować jego istniejący identyfikator profilu.
3. Porównaj liczbę i zakres dat w dziennikach, plan, przepisy własne i notatki. Odczyt VitaUp jest stronicowany, a konto dziecka pobiera tylko własny dziennik. Dziecko i dorosły nie wykonują zapytań o pomiary, prywatne notatki ani pełne kopie.
4. Sprawdź równoległą pracę na iPhonie z ZDS. Ten etap VitaUp działa w trybie odczytu. Nawet przy bezpośrednim wywołaniu starej funkcji klienta transport blokuje modyfikacje tabel i RPC zapisu.

Wariant z wcześniejszym schematem ZDS może opcjonalnie udostępnić czat i ustawienia wspólne dorosłemu i dziecku przez funkcję z `supabase/vitaup/odczyt-profilu.sql`. Funkcja zwraca projekcję bez danych medycznych i zachowuje dotychczasowe tabele i polityki ZDS. Jej brak nie blokuje logowania ani odczytu dziennika. Test należy wykonać na odrębnej bazie przed wdrożeniem produkcyjnym.

## Przed udostępnieniem w App Store

- Potwierdzić na fizycznym iPhonie Keychain, odświeżanie sesji, odczyt danych każdej roli, wylogowanie i przywracanie kopii. Klient web przechowuje sesję w pamięci, a wersja iOS w Keychain dostępnej po odblokowaniu urządzenia.
- Uzgodnić i przetestować zasady zapisu równoległego oraz uprawnienia serwera dla starego i nowego klienta. Starszy ZDS może mieć szeroki dostęp do dawnych rekordów `family_data.prof` i kopii. Ograniczenia klienta VitaUp nie zmieniają tych uprawnień. Migracja ZDS-013 wymaga weryfikacji zgodności z działającym ZDS.
- Ustalić proces usuwania współdzielonego konta i danych, politykę prywatności, etykiety App Store oraz odseparowane konto recenzenckie z wymyślonymi danymi.
- Zatwierdzić podpis, dostępność nazwy w App Store Connect i wydanie. TestFlight i App Store użyją tego samego identyfikatora aplikacji VitaUp.
