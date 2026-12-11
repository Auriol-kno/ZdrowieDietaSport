# Polityka prywatności VitaUp — projekt do publikacji

**Wersja robocza, 11 grudnia 2026 r.** Przed umieszczeniem adresu w App Store Connect należy uzupełnić oznaczone pola i potwierdzić zasady usuwania danych kont rodzinnych. Dokument dotyczy aplikacji iOS VitaUp, w tym jej połączenia z rodzinną bazą ZdrowieDietaSport (ZDS).

## 1. Kto odpowiada za dane i jak się skontaktować

Administratorem danych związanych z kontem i opcjonalną synchronizacją jest **Tomasz Kmiecik**, kontakt: **[PUBLICZNY E-MAIL DS. PRYWATNOŚCI]**. **[ADRES POCZTOWY ADMINISTRATORA, JEŚLI WYMAGANY]**. Jeśli administrator ZDS jest innym podmiotem, należy wskazać go tutaj wraz z podziałem odpowiedzialności przed włączeniem synchronizacji dla użytkowników spoza rodziny.

## 2. Tryb podstawowy: dane pozostają na urządzeniu

Można korzystać z VitaUp bez konta. Podane imię i wybór profilu, posiłki i ich godziny, zdjęcia wybrane przez użytkownika, woda i napoje, aktywności, cele, umowne monetki oraz ustawienia są zapisywane lokalnie na urządzeniu. Wersja iOS przechowuje dziennik także w pliku aplikacji, który jest wyłączony z kopii iCloud. Samo utworzenie lokalnego profilu nie tworzy konta w naszej bazie i nie przesyła dziennika do ZDS. Urządzenie może jednak tworzyć systemowe kopie danych aplikacji według ustawień iCloud użytkownika; należy potwierdzić zakres takich kopii przed obietnicą całkowitego braku zapisu w chmurze.

Można wyeksportować kopię JSON do Plików albo udostępnić ją samodzielnie. Od tej chwili bezpieczeństwo kopii zależy również od wybranej lokalizacji i usług udostępniania. W ustawieniach można usunąć dane lokalne. Usunięcie aplikacji usuwa jej lokalną pamięć zgodnie z działaniem iOS, ale nie usuwa kopii wcześniej wyeksportowanych poza aplikację. Nie importujemy kopii do bazy automatycznie po wpisaniu imienia ani po samym utworzeniu konta.

## 3. Konto i opcjonalna synchronizacja rodziny

Jeżeli użytkownik wybierze rejestrację lub logowanie i połączenie z ZDS, przetwarzamy adres e-mail, dane uwierzytelniające i identyfikatory konta, a także informacje o członkostwie i roli w rodzinie. Po świadomym włączeniu zapisu do rodziny mogą być synchronizowane wybrane wpisy dziennika, zdjęcia posiłków, godziny, plany, cele, reguły nagród i ustawienia profilu. Funkcje rodzinne mogą ponadto obejmować wiadomości, pomiary oraz notatki związane z dietą i zdrowiem. Dane są widoczne uprawnionym osobom w danej rodzinie zgodnie z ich rolą; rodzic może mieć szerszy dostęp. Aplikacja używa Supabase do uwierzytelniania i przechowywania rodzinnych danych w regionie UE. Bieżące działanie synchronizacji oraz zakres zapisu zależą od konfiguracji konta i połączenia rodziny.

Lokalna kopia dziennika pozostaje oddzielna od danych rodzinnych. Jeżeli w przyszłości zaoferujemy import tej kopii do konta, wyraźnie pokażemy zakres danych i poprosimy o potwierdzenie przed wysłaniem. Odłączenie telefonu lub wylogowanie nie usuwa danych, które zostały już zapisane w bazie rodziny.

## 4. Po co przetwarzamy dane

Używamy danych konta do umożliwienia logowania i obsługi wybranych funkcji rodzinnych. Dane dziennika służą do wyświetlania historii posiłków, nawodnienia i ruchu, obliczania postępów oraz prowadzenia motywacyjnego systemu monetek. Zdjęcia użytkownik wybiera opcjonalnie, a aparat może być użyty do zeskanowania kodu QR parującego telefon z rodziną. Nie wykorzystujemy danych zdrowotnych do reklamy. Monetki są umownym wskaźnikiem postępu, a nie środkiem płatniczym ani obietnicą wypłaty.

**Do ustalenia przed publikacją:** należy wskazać konkretną podstawę prawną dla prowadzenia konta i synchronizacji (art. 6 RODO) oraz osobno podstawę przetwarzania danych o zdrowiu, jeżeli są zbierane (art. 9 RODO). Jeżeli podstawą danych o zdrowiu będzie wyraźna zgoda, jej udzielenie i wycofanie muszą mieć działający mechanizm w aplikacji. Sama treść tej polityki nie zastępuje zgody.

## 5. Płatny dostęp — planowana funkcja

Płatna opcja i automatyczne utworzenie miejsca w naszej bazie dla użytkownika i jego rodziny **nie są obecnie dostępne w wydaniu VitaUp objętym tym projektem**. Przed ich uruchomieniem zaktualizujemy tę politykę, ekran zakupu i informacje o odbiorcach danych, płatnościach oraz zasadach retencji. Zakup nie powinien samoczynnie wysyłać wcześniejszego lokalnego dziennika do bazy bez wyraźnej decyzji użytkownika. Jeśli rozliczenia będą odbywały się przez Apple, Apple będzie przetwarzać dane płatności według własnych zasad; należy potwierdzić rzeczywisty sposób rozliczeń przed dodaniem tego opisu do wersji produkcyjnej.

## 6. Dzieci i dostęp rodzica

VitaUp może służyć dziecku pod nadzorem rodzica lub opiekuna. Za utworzenie i zarządzanie kontem rodziny oraz decyzję o udostępnieniu danych dziecka innym członkom rodziny odpowiada rodzic lub opiekun. Nie należy publikować zdjęć i notatek medycznych dziecka poza prywatną rodziną. Aplikacja służy do kształtowania nawyków; nie diagnozuje ani nie zastępuje lekarza czy dietetyka. **Przed udostępnieniem publicznym trzeba potwierdzić mechanizm zgody rodzica i kategorię wiekową.**

## 7. Odbiorcy i przekazywanie danych

Dane lokalne pozostają na urządzeniu, chyba że użytkownik sam wybierze eksport lub funkcję sieciową. Dane konta i rodziny obsługuje dostawca infrastruktury Supabase na zlecenie administratora, a uprawnieni członkowie rodziny widzą dane zgodnie z dostępem w aplikacji. Apple może obsługiwać dystrybucję aplikacji i systemowe udostępnianie plików według własnych zasad. Nie sprzedajemy danych użytkowników ani nie dodaliśmy reklamowego śledzenia w aplikacji. **Przed publikacją należy potwierdzić umowę z dostawcą, lokalizację i ewentualne transfery poza EOG oraz uzupełnić tę część o stosowane zabezpieczenia.**

## 8. Jak długo przechowujemy dane i jak je usunąć

Dane lokalne są przechowywane do czasu ich usunięcia w ustawieniach lub usunięcia aplikacji. Eksportowane kopie użytkownik usuwa sam w miejscu, do którego je zapisał. Dane konta i rodzinne pozostają w bazie do czasu usunięcia konta lub danych rodziny, z wyjątkiem informacji, które trzeba zachować przez okres wymagany prawem. **Przed publikacją należy określić konkretny czas albo kryteria retencji, w tym kopii rodzinnych i danych po zamknięciu konta.**

Ustawienia VitaUp pozwalają usunąć lokalny dziennik. **Obecna wersja nie ma jeszcze działającej funkcji usunięcia całego konta ZDS i powiązanych danych w aplikacji.** Przed zgłoszeniem do App Store dodamy tę funkcję oraz opiszemy jej działanie tutaj. Do tego czasu prośby dotyczące konta można kierować na podany wyżej adres po jego uzupełnieniu; sama korespondencja nie zastąpi wymaganej przez Apple funkcji usuwania konta.

## 9. Prawa użytkownika

W odniesieniu do danych konta i synchronizacji można wystąpić o dostęp do danych, sprostowanie, usunięcie, ograniczenie przetwarzania i przeniesienie danych, a w odpowiednich przypadkach wnieść sprzeciw lub wycofać zgodę bez wpływu na wcześniejsze zgodne z prawem przetwarzanie. Można złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych. Prośby kieruje się na adres kontaktowy z pkt 1; w przypadku danych dziecka może być konieczne potwierdzenie uprawnienia rodzica lub opiekuna. Dane przechowywane wyłącznie na urządzeniu użytkownik obsługuje bezpośrednio w ustawieniach aplikacji.

## 10. Bezpieczeństwo i zmiany polityki

Stosujemy ograniczenia dostępu do danych rodzinnych i połączenia szyfrowane podczas transmisji. Kod QR służy do połączenia urządzenia z rodziną. Plik eksportu może zawierać wrażliwe wpisy i zdjęcia, dlatego należy przechowywać go w bezpiecznym miejscu. Gdy sposób działania aplikacji lub odbiorcy danych się zmienią, zaktualizujemy politykę i datę jej obowiązywania przed uruchomieniem nowych funkcji.

---

### Lista do zamknięcia przed App Store

- Administrator, publiczny kontakt i — w razie potrzeby — adres oraz rola operatora ZDS.
- Podstawa art. 6 i art. 9 RODO; faktyczny mechanizm zgody na dane szczególne.
- Umowa, retencja, usuwanie i transfery u dostawcy bazy; zakres dostępu członków rodziny.
- Usunięcie konta w aplikacji, test procesu oraz aktualizacja pkt 8.
- Publiczny adres gotowego tekstu, odnośnik w aplikacji i deklaracja App Privacy w App Store Connect.
