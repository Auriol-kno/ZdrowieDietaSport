# Próba protokołu dziennika

Punkt powrotu aplikacji: 59aadeed. Nowe SQL jest przeznaczone do przeglądu. Instalacja journal-protocol.sql przez właściciela day_logs nie przyznaje klientom prawa wykonania RPC.

1. Na odseparowanym klastrze PostgreSQL zainstaluj sterownik Node pg poza repozytorium i uruchom z katalogu projektu np. NODE_PATH=/tmp/vu-pg/node_modules node supabase/tests/journal-protocol.cjs 127.0.0.1 29871. Test tworzy nową bazę, stub tożsamości i rzeczywisty schemat z RLS. Lokalny użytkownik systemowy powinien być właścicielem klastra.
2. Stary ZDS wysyła upsert całego dnia z sync.js. Przed pierwszym zapisem RPC taki zapis nadal działa. Po pierwszym zapisie RPC dzień staje się chroniony. Stary klient dostaje błąd 40001 także dla świeżego zapisu. Jego niezsynchronizowane zmiany wymagają świadomego uzgodnienia. Nie ponawiać ich przez zastępowanie całego dnia.
3. Nowy klient przesyła identyfikatory profilu, dnia, posiłku, wpisu i operacji. Po utracie odpowiedzi powtarza identyczną operację. Poprzedni identyfikator zatwierdzonej operacji jest warunkiem edycji. Różne wpisy można dopisywać równolegle. RPC obsługuje wpisy tworzone tym protokołem. Istniejące dane pozostają w JSON dnia.
4. Przed aktywacją potrzebny jest klient ZDS rozpoznający chroniony dzień i zachowujący lokalne zmiany po konflikcie, odczyt wersji wpisu na drugim urządzeniu, bezpieczna ścieżka dla sparowanego urządzenia i migracja identyfikatorów starszych wpisów. Zweryfikować wymianę przez PostgREST, odtworzenie kopii wraz z unieważnieniem starych operacji, ochronę kcal i iOS z tym transportem. Do tego czasu pozostawić uprawnienia RPC wyłączone. Zgoda testowa w skrypcie jest ograniczona do fikcyjnej bazy.
5. Rollback: wykonać journal-rollback.sql jako właściciel. Przed pierwszą operacją usuwa mechanizm. Po pierwszym zapisie usuwa punkt zapisu, zachowuje treść, rejestr i blokadę zapisu starym klientem. Dalsze usunięcie blokady wymaga uzgodnienia starszych niezapisanych kopii dni. Kopia aplikacji obejmuje JSON dziennika. Rejestr operacji znajduje się osobno i wymaga kopii bazy.

## Próba integracji po 8afcc895

Na świeżej bazie testowej wykonać schema.sql, aktualne parowanie-dziecka.sql, journal-protocol.sql i journal-device.sql w tej kolejności. Baza, na której zastosowano wcześniejszy projekt 8afcc895, wymaga osobnej migracji aktualizującej. Skryptu instalacji od zera nie należy powtarzać na bazie z danymi.

Test lokalny z prawdziwym HTTP: POSTGREST_BIN=/sciezka/postgrest NODE_PATH=/sciezka/node_modules node supabase/tests/journal-protocol.cjs 127.0.0.1 29871. Wymaga pustego izolowanego klastra PostgreSQL i wolnego portu 29872. Sprawdzono PostgreSQL 17.12 i PostgREST 16.7. Test tworzy dwie role aplikacyjne i fikcyjną sesję JWT. Role do wywołania nowych RPC przyznaje tylko w nowej bazie testowej.

Najpierw przetestować klienta ZDS z kopią lokalnych niezapisanych wpisów, potem zaktualizować obie aplikacje przy wyłączonej fladze VITAUP_JOURNAL_WRITE. Testowe włączenie wymaga jawnego true i osobnych, minimalnych grantów RPC. Starszy klient nadal może czytać. Przy konflikcie nowy klient zachowuje lokalny dzień, a użytkownik może ponownie dodać wybraną nazwę posiłku. Taka operacja nie przenosi zdjęcia ani innych metadanych. Przed wdrożeniem wymagane są próby odzyskania stanu wraz z wersjami wpisów i ponownego logowania na rzeczywistym urządzeniu.
