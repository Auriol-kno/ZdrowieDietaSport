# VitaUp na iOS

> **Aktualizacja 11 grudnia 2026:** [bieżące przekazanie dla Claude](VITAUP_HANDOFF_2026-12-11.md) opisuje stan po tagu `vitaup-testflight-11`. Poniższe wpisy są historią rozwoju; stare numery tagów, opis trybu tylko do odczytu i przykładowy target `feature/vitaup-sync` nie są aktualną instrukcją wydania. Punktem odniesienia jest `release/vitaup`.

## Gałąź feature/vitaup-sync · stan prac

Onboarding lokalny ma dwa ekrany zgodne z zatwierdzonym wzorem: wybór profilu i imienia, potem plan Posiłki/Woda/Ruch/Motywacja. Postacie pojawiają się tylko na pierwszym ekranie. Lokalny tryb zapisuje imię, plan posiłków, dziennik i nagrodę domyślną 1 zł, pozwala zmienić kwotę oraz zachowuje eksport/import formatu 1.

Zapis rodzinny: `supabase/vitaup/sync-dnia.sql` zawiera funkcję atomowego zapisu dziennika z kontrolą wersji i uprawnieniami RLS; 10 grudnia wdrożono ją do ZDS po wykonaniu prywatnej kopii sześciu tabel. Sprawdzono sumę kontrolną kopii, zgodność liczby rekordów i odmowę dostępu do niej obu rolom aplikacji. Zapis, konflikt i odmowę dostępu obcemu profilowi sprawdzono w transakcji z wycofaniem; suma danych dziennika po teście jest niezmieniona. Klient ma kolejkę offline przypisaną do konta, scalanie niezależnych zmian i ręczne rozstrzygnięcie konfliktu tego samego pola. Pakiet z połączeniem ZDS włącza `VITAUP_FAMILY_WRITE`; pakiet bez połączenia nadal ma wyłącznie tryb lokalny.

Plan i nagrody: `sync-planu-nagrod.sql` dodaje funkcje zapisu z kontrolą wersji oraz bezpieczny odczyt reguły nagród bez prywatnej zawartości `family_data.prof`. Wdrożono 10 grudnia, sprawdzono zapis i konflikt w transakcji z wycofaniem. Pakiet iOS z konfiguracją ZDS włącza zapis z kontrolą wersji.

Telefon dziecka: profil dziecka nie ma konta Auth. Po osobnej zgodzie właściciela wdrożono `parowanie-dziecka.sql` i `sync-telefonu-dziecka.sql`. Token urządzenia jest losowy, przechowywany jako hash w bazie, ograniczony do przypisanego dziecka, ważny 90 dni i odwoływalny przez rodzica. Kod QR wygasa po 15 minutach i może być użyty raz. Test transakcyjny z rolą `anon` sprawdził parowanie, odczyt, zapis, konflikt i odmowę dla nieważnego tokenu; wszystkie wiersze testowe wycofano. Test na fizycznych iPhone'ach pozostaje do zrobienia.

VitaUp jest oddzielną aplikacją z projektem iOS w `ios/App/App.xcodeproj`. Przyjęty identyfikator to `pl.knoflow.vitaup`. Trzeba potwierdzić jego dostępność po wybraniu zespołu Apple Developer. Projekt używa Capacitor 9 i wymaga Node 24, Xcode z aktualnym SDK oraz iOS 16 lub nowszego na urządzeniu.

## Złożenie aplikacji i test na iPhonie

`npm start` serwuje lokalny pakiet VitaUp. Bez zmiennych Supabase ekran logowania nie połączy się z bazą.

```sh
npm ci
npm test
npm run ios:prepare
open ios/App/App.xcodeproj
```

`ios:prepare` odczytuje publiczny adres i klucz anon z konfiguracji śledzonej na `origin/main`, pakuje lokalny SDK Supabase i kopiuje zasoby iOS. Wykonanie polecenia nie łączy się z bazą. Dla niezależnego projektu testowego można podać `VITAUP_SUPABASE_URL` i `VITAUP_SUPABASE_PUBLIC_KEY` oraz wykonać `npm run ios:sync`. Skrypt odrzuca klucze z uprawnieniami serwisowymi. iOS zawiera lokalne przykłady VitaUp. Serwerowy tryb demonstracyjny ZDS i pliki podglądu Cloud są pomijane.

W Xcode wybierz schemat **VitaUp** i zespół w **Signing & Capabilities**. Uruchom aplikację na iPhonie, następnie zarchiwizuj z ustawieniem **Any iOS Device**. Przesłanie do TestFlight wymaga powiązanego rekordu VitaUp w App Store Connect, podpisu i konta Apple Developer. Pierwszą kompilację przeznacz do wewnętrznych testów. Wyeksportowane środowisko projektu nie zawiera podpisu ani danych Apple.

## Kompilacja w GitHub Actions

Workflow **VitaUp iOS** uruchamia testy Node oraz kompiluje i uruchamia aplikację na symulatorze iPhone’a po zmianach na `release/vitaup`. W wynikach zadania **Testy i kompilacja symulatora** jest archiwum `VitaUp-iOS-simulator`. Pakiet symulatora nie zawiera konfiguracji bazy i wymaga symulatora na Macu. Nie da się go zainstalować bezpośrednio na iPhonie. [Przebiegi VitaUp](https://github.com/Auriol-kno/ZdrowieDietaSport/actions?query=branch%3Arelease%2Fvitaup)

### Jednorazowe przygotowanie TestFlight

1. W App Store Connect utwórz rekord **VitaUp** dla identyfikatora projektu (`pl.knoflow.vitaup`, chyba że wymaga zmiany przed pierwszą wysyłką).
2. Przygotuj certyfikat **Apple Distribution** z pasującym kluczem prywatnym w pliku `.p12`, hasło do `.p12` oraz profil dystrybucji **App Store Connect** dla tego samego identyfikatora i certyfikatu.
3. Wygeneruj klucz API App Store Connect z prawem wysłania kompilacji, zapisz plik `.p8`, **Key ID** i **Issuer ID**.
4. W GitHub otwórz **Settings → Environments** i utwórz `vitaup-testflight`. W **Deployment branches and tags** pozwól na tagi `vitaup-testflight-*`. Dodaj sekrety bezpośrednio w tym środowisku.

| Sekret | Wartość |
| --- | --- |
| `APPLE_DIST_CER_BASE64` | Certyfikat Apple Distribution (`.cer` z portalu) zapisany jako Base64 |
| `APPLE_DIST_KEY_BASE64` | Niezaszyfrowany klucz prywatny tego certyfikatu (`.key` / `.pem`) zapisany jako Base64 |
| `APPLE_PROFILE_BASE64` | Plik `.mobileprovision` zapisany jako Base64 |
| `ASC_KEY_BASE64` | Klucz API `.p8` zapisany jako Base64 |
| `ASC_KEY_ID` | Key ID z App Store Connect |
| `ASC_ISSUER_ID` | Issuer ID z App Store Connect |

Workflow sprawdza, czy klucz pasuje do certyfikatu, i tworzy z nich `.p12` na runnerze z jednorazowym hasłem, więc nie trzeba pamiętać hasła ani mieć Maca. Zamiast tej pary można nadal podać gotowy `.p12`: `APPLE_CERTIFICATE_BASE64` i `APPLE_CERTIFICATE_PASSWORD` (para `.cer` + klucz ma pierwszeństwo). Po imporcie workflow sprawdza też, czy certyfikat jest w profilu VitaUp.

Na macOS komenda `base64 -i plik.p12 | pbcopy` kopiuje zakodowany plik do schowka. Wklej wartość wyłącznie w pole sekretu GitHub. Pliki, ich wersje Base64 i hasło trzymaj poza repozytorium i czatem.

### Wysłanie kompilacji

Zatwierdź wybraną wersję z gałęzi wydania, a potem utwórz tag. Dla kolejnego wydania użyj następnej nazwy.

```sh
git fetch origin release/vitaup
git tag vitaup-testflight-1 origin/release/vitaup
git push origin refs/tags/vitaup-testflight-1
```

Bez komputera tag tworzy się w GitHubie: Releases → Draft a new release, Tag `vitaup-testflight-<N>` (Create new tag), Target `feature/vitaup-sync`, Pre-release, Publish. Każde wydanie dostaje kolejny numer; ponowne uruchomienie starego tagu używa starej wersji workflow. Tag uruchamia testy, podpis, eksport IPA i wysyłkę do App Store Connect. Kompilacja jest przypisywana do TestFlight przez Apple po przetworzeniu. Przypisz ją do swojej grupy testerów w App Store Connect. Ten krok nie składa wersji do publicznej recenzji ani nie publikuje jej w App Store. Build z konfiguracją ZDS włącza rodzinny zapis z kontrolą wersji.

## Odbiór danych istniejącej rodziny

1. Na każdym używanym urządzeniu ZDS zsynchronizuj wpisy i zapisz kopię w formacie 1. Porównaj stan kopii z dziennikiem, zdjęciami i notatkami na telefonie. Test przywracania wykonaj na odizolowanych danych.
2. Zaloguj się do VitaUp tym samym kontem e-mail. Aplikacja odczyta istniejące przypisanie konta z `members`, zachowując identyfikatory rodziny i profilu. Profil dziecka bez przypisanego konta jest widoczny rodzicowi. Przy wprowadzaniu konta dla dziecka trzeba zachować jego istniejący identyfikator profilu.
3. Porównaj liczbę i zakres dat w dziennikach, plan, przepisy własne i notatki. Odczyt VitaUp jest stronicowany, a konto dziecka pobiera tylko własny dziennik. Dziecko i dorosły nie wykonują zapytań o pomiary, prywatne notatki ani pełne kopie.
4. Sprawdź równoległą pracę na iPhonie z ZDS. VitaUp używa osobnych RPC z kontrolą wersji i zachowuje kolejkę offline. Starszy klient ZDS nadal używa dotychczasowego zapisu, więc jego równoległe zmiany wymagają obserwacji w testach wewnętrznych.

Po zalogowaniu kontem rodzica VitaUp otwiera dziennik dziecka, jeśli rodzina ma taki profil. Rodzic przechodzi do panelu przyciskiem **Panel rodzica** i potwierdza wejście. Odczyt prywatnych notatek i pomiarów zaczyna się po potwierdzeniu. Konto dziecka nie ma przycisku panelu. Nowe konto powstaje w istniejącym Auth ZDS i może wymagać potwierdzenia e-mail. Powiązanie konta z profilem odbywa się w ZDS. Działanie dostarczania i przekierowania e-mail z produkcji wymaga testu.

Wariant z wcześniejszym schematem ZDS może opcjonalnie udostępnić czat i ustawienia wspólne w widoku dziecka przez funkcję z `supabase/vitaup/odczyt-profilu.sql`. Funkcja zwraca projekcję bez danych medycznych i zachowuje dotychczasowe tabele i polityki ZDS. Jej brak nie blokuje logowania ani odczytu dziennika. Test należy wykonać na odrębnej bazie przed wdrożeniem produkcyjnym.

## Telefon dziecka i odświeżanie dziennika

1. Na odseparowanej bazie uruchom `supabase/vitaup/parowanie-dziecka.sql` po schemacie ZDS i przetestuj parowanie. Skrypt dodaje tabele kodów i urządzeń oraz celowe funkcje RPC. Dotychczasowe konta, profile i dzienniki zachowują identyfikatory i reguły dostępu.
2. Na telefonie rodzica otwórz **Ustawienia → Panel rodzica**, potwierdź przejście, wybierz dziecko w sekcji **Rodzina** i stuknij **Wygeneruj kod QR**. Kod jest ważny 15 minut i może zostać użyty raz.
3. Na telefonie dziecka otwórz **Połącz telefon dziecka → Zeskanuj kod QR**. Skaner używa aparatu na obsługiwanym iPhonie. Kod można także wpisać ręcznie. Połączenie na iOS jest zapisywane w Keychain, jest ważne do 90 dni i można je wcześniej odwołać z panelu rodzica.
4. VitaUp odczytuje ten sam dziennik w ZDS. Ekran **Dziś** odświeża się po powrocie do aplikacji i co minutę, gdy jest otwarty. Zapisy VitaUp używają kontroli wersji; jednoczesne edycje z dwóch fizycznych telefonów wymagają testu wewnętrznego.

## Przed udostępnieniem w App Store

- Potwierdzić na fizycznym iPhonie Keychain, odświeżanie sesji, odczyt danych każdej roli, wylogowanie i przywracanie kopii. Klient web przechowuje sesję w pamięci, a wersja iOS w Keychain dostępnej po odblokowaniu urządzenia.
- Uzgodnić i przetestować zasady zapisu równoległego oraz uprawnienia serwera dla starego i nowego klienta. Starszy ZDS może mieć szeroki dostęp do dawnych rekordów `family_data.prof` i kopii. Ograniczenia klienta VitaUp nie zmieniają tych uprawnień. Migracja ZDS-013 wymaga weryfikacji zgodności z działającym ZDS.
- Ustalić proces usuwania współdzielonego konta i danych, politykę prywatności, etykiety App Store oraz odseparowane konto recenzenckie z wymyślonymi danymi.
- Zatwierdzić podpis, dostępność nazwy w App Store Connect i wydanie. TestFlight i App Store użyją tego samego identyfikatora aplikacji VitaUp.

## Wydanie lokalne · 9 grudnia 2026

- Ikona: zatwierdzony plik „Neonowa ikona jabłka z zegarem.png” (jabłko, timer, dynamiczna strzałka, limonka/czerń). Zmieniono wyłącznie rozmiary, bez nowego projektu. Katalog zawiera 18 wpisów iPhone/iPad/App Store, RGB bez alfa. `tools/vitaup-icons.py <oryginał.png>` odtwarza warianty (Pillow).
- Lokalny magazyn nadal używa `vitaup.local.v1`; ZDS `zds.v1` i baza rodzinna nie są modyfikowane. Istniejący tryb rodzinny pozostaje tylko do odczytu.
- Ustawienia → Kopia danych: eksport JSON formatu 1 z identyfikatorem `ZdrowieDietaSport` i `source: VitaUp-local`. Obsługiwane są też poprzednie kopie `app: VitaUp`. iOS eksportuje plik przez natywny arkusz udostępniania (Zapisz w Plikach).
- Przywrócenie wymaga wyboru profilu i potwierdzenia. Kopia VitaUp odtwarza stan lokalny. Import ZDS kopiuje wyłącznie wybrany profil, jego dziennik (w tym zdjęcia, wodę, napoje, aktywności) i godziny posiłków; nie kopiuje rodziny, synchronizacji, wspólnego planu ani prywatnych notatek innych osób. Identyfikator profilu lokalnego pozostaje `local-user`.
- Przed podmianą zapisywana jest kopia `vitaup.local.before-restore.v1`. Brak miejsca przerywa operację bez podmiany aktywnych danych. Cofnięcie zachowuje także stan sprzed cofnięcia. Kopie mają limit importu 20 MB, nieobsługiwane wersje i niepoprawne struktury są odrzucane.
- Poprzednie tagi TestFlight pozostają bez zmian. Powrót: wybór poprzedniego dostępnego buildu w TestFlight lub nowe wydanie z poprzedniego commita. Przed zmianą wersji należy wyeksportować lokalny dziennik; nie odinstalowywać aplikacji.
- CI: zwiększono limit rozruchu symulatora z 5 do 10 minut po potwierdzonym timeout migracji LaunchServices/Keychain. Podpis nadal dotyczy tylko celu App. Dodano deklarację używania wyłącznie szyfrowania zwolnionego (HTTPS/systemowe).
