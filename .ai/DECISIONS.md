# DECISIONS – decyzje projektowe

Format: data · decyzja · powód · kto zdecydował.

- 2026-11-20 · PWA bez frameworka i bez budowania (zwykłe skrypty, `localStorage`) · szybkie zmiany, działa z ekranu iPhone'a, GitHub Pages · właściciel + Claude
- 2026-11-20 · Supabase zamiast Firebase, region UE · relacyjna baza z RLS, dane rodziny w UE · właściciel
- 2026-11-20 · Zasady diety jako dane (`data/rules.json`), ocena produktów i przepisów automatycznie · łatwa aktualizacja po wizytach · Claude
- 2026-11-20 · Air fryer dozwolony, ale bez panierki i z minimalną ilością oliwy · potwierdzenie właściciela, zalecenia „bez pieczenia z tłuszczem” · właściciel
- 2026-11-21 · Logowanie e-mail + hasło (zamiast kodu z maila), użytkownicy zakładani ręcznie w Supabase · kod z maila nie działał wygodnie w aplikacji z ekranu iPhone'a, darmowy plan bez szablonu OTP · właściciel + Claude
- 2026-11-21 · Wspólne dane rodziny w `family_data` (klucze plan/recipes/pantry/shop/prof) ze scalaniem trójstronnym pozycja po pozycji · edycja na kilku telefonach bez nadpisywania · Claude
- 2026-11-22 · Zapamiętane dane logowania na telefonie (`zds.cred`), usuwane przy wylogowaniu · aplikacja ma się nie wylogowywać · właściciel
- 2026-11-24 · Monetki: wariant 1 (7 × 2 zł w delikatnej „fiolce”) · wybór z 3 wariantów · właściciel
- 2026-11-27 · Czat i ustawienia nagród w `family_data.prof` (wpisy `_m_<id>`, `_reward`) zamiast nowych tabel · bez migracji · Claude
- 2026-11-27 · Usuwanie tylko własnych wiadomości, potwierdzenie i 10 s na cofnięcie · bezpieczeństwo przed pomyłką · właściciel
- 2026-11-27 · Tryb rodzica trwa do ręcznego wyłączenia (`zds.parent`) · wymaganie właściciela · właściciel
- 2026-12-03 · Dane medyczne dziecka nie trafiają do publicznego repo; „Info od lekarza” wgrywane z pliku i synchronizowane prywatnie (`_doc_<id>`) · repo i strona są publiczne · Claude, zaakceptowane
- 2026-12-03 · Nowsze zalecenia wygrywają przy sprzeczności (miód → zakazany), z adnotacją „do potwierdzenia” · zasada ostrożności · Claude
- 2026-12-03 · IG przepisu = najwyższy przybliżony IG składnika węglowodanowego · prosta, przejrzysta reguła; orientacyjnie · Claude
- 2026-12-05 · Domyślne godziny posiłków 7–19 co 3 h · śniadanie 7, kolacja 19, owoce do 16 · właściciel
- 2026-12-07 · Kierunek: App Store (Capacitor), konta dla każdego, tryb „Tylko ja” · właściciel
