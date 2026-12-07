# STATE – stan projektu

Aktualizacja: 2026-12-07 · ostatni commit funkcji: `1ad1ea1` · cache service workera: `zds-v70`

## Działa (na main, opublikowane na GitHub Pages)

- Dziennik dnia: 5 posiłków z oceną zgodności z zaleceniami, zdjęcia posiłków, woda (kapsułka), napoje, aktywność ze spalonymi kcal, pasek „do następnego posiłku”, dźwięk pory posiłku, uzupełnianie dni wstecz z kalendarza.
- Plan tygodnia i miesiąca, lista zakupów, spiżarnia, propozycje dań między rodzicem i dzieckiem.
- Przepisy: 140 (122 „ubogoenergetyczne” z 19.11, 18 z niskim IG z 03.12), tryb gotowania krok po kroku z minutnikiem, filtr diety, sortowanie po IG/kcal/czasie, własne przepisy rodziny.
- Sprawdź: wyszukiwarka produktów według zasad dietetyka (odmiany słów, „zależy od rodzaju”).
- Rodzina: logowanie e-mail + hasło (zapamiętane na telefonie), rodzina z kodem zaproszenia, synchronizacja dni i wspólnych danych (`family_data`), automatyczna synchronizacja co minutę.
- Tryb rodzica (PIN), podgląd profilu dziecka, telefon dziecka (zablokowany profil), „Dania dla mnie” z prośbami dziecka o danie.
- Monetki motywacyjne z regułami rodzica, czat rodzinny, kopie zapasowe (plik i baza), raport XLSX na maila, statystyki, 9 motywów kolorystycznych, godziny posiłków ustawiane przez rodzica, sekcja „Info od lekarza – dieta”.

## Wymaga działania właściciela

- Supabase: czy uruchomiono `supabase/migracja-3-kopie-zapasowe.sql` (kopie w bazie).
- Wgranie pliku z notatkami od lekarza w aplikacji (plik nie jest w repo).
- Ustawienie „Mój profil na tym telefonie” na każdym telefonie.

## Niesprawdzone

- Na prawdziwym iPhonie: klawiatura w czacie, pola godzin, cały przepływ próśb o danie między dwoma telefonami, kopie w bazie.

## Kierunek

- W toku (zlecone ChatGPT): pomiary dziecka, odczyt wydruku z wagi, notatki ze skanów – `docs/HANDOFF_POMIARY_NOTATKI.md`.
- Przygotowanie do App Store: `docs/APPSTORE_ROADMAP.md`.
