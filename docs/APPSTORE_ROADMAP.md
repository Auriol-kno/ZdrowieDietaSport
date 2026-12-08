# Plan wdrożenia do App Store

Stan: 2026-12-07. Szacunek: ok. 3–4 tygodnie pracy nad kodem, 5–8 tygodni do publikacji (z testami i recenzją Apple).

VitaUp ma projekt iOS i odczyt dotychczasowej bazy ZDS. Kroki do wewnętrznego TestFlight i odbioru danych opisano w [instrukcji VitaUp](VITAUP_IOS.md).

## Etap 1 – konta dla każdego (3–5 dni)

- Samodzielna rejestracja z potwierdzeniem e-mail, reset hasła (Supabase Auth; własny SMTP).
- Ekran startowy: „Tylko ja” (bez rodziny, opcjonalnie bez konta) albo „Rodzina” (rodzic zakłada rodzinę, zaprasza kodem; zgoda rodzica na konto dziecka – RODO).
- **Usuwanie konta i danych w aplikacji** (wytyczna Apple 5.1.1(v)); samo wyłączenie konta nie wystarczy. Funkcja w bazie usuwająca członkostwo, dni, kopie i użytkownika.
- Bez logowania dla funkcji, które go nie wymagają (5.1.1(v)).

## Etap 2 – dieta dla każdego (3–5 dni)

- Zasady jako dane rodziny: szablon ogólnej zdrowej diety + własne zalecenia od lekarza/dietetyka (import, edycja).
- Usunięcie z kodu założeń jednego dziecka (powitanie, domyślne kcal, zalecenia z wizyt).
- Ostrożne sformułowania (aplikacje medyczne mają ostrzejszą recenzję, 1.4.1); informacja „nie zastępuje porady lekarza”.

## Etap 3 – aplikacja natywna (4–7 dni)

- Capacitor (ten sam kod w WKWebView), ikony, ekran startowy.
- Funkcje natywne (wytyczna 4.2, nie „opakowana strona”): lokalne powiadomienia o porach posiłków, aparat, udostępnianie raportu, trwały zapis danych.
- Wymaga Maca z Xcode albo budowania w chmurze; konto Apple Developer.

## Etap 4 – prawo i sklep (2–3 dni)

- Polityka prywatności (link w aplikacji i w App Store Connect, 5.1.1(i)), regulamin, strona wsparcia.
- Etykiety prywatności (dane zdrowotne, zdjęcia, e-mail), kategoria wiekowa, aplikacja dla rodziców (nie kategoria „Dla dzieci”).
- Dane zdrowotne bez reklam i analityki (5.1.3).
- Zrzuty ekranu, opis, konto testowe dla recenzenta.

## Etap 5 – testy i recenzja (1–3 tygodnie)

- TestFlight w rodzinie, poprawki, zgłoszenie do recenzji.

## Infrastruktura

- Supabase Pro (darmowy plan wstrzymuje projekt po tygodniu bez aktywności, limit wysyłki e-maili).
- Własny SMTP (np. Resend) do potwierdzeń i resetu hasła.
