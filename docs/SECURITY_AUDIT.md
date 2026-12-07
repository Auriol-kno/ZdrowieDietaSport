# Przegląd bezpieczeństwa i prywatności

Stan: 2026-12-07 (przegląd kodu przez Claude, bez testów penetracyjnych). Priorytet: W – wysoki, Ś – średni, N – niski.

## Co jest dobrze

- Tylko klucz `anon` w kodzie; `service_role` nigdy nie trafia do repo ani aplikacji.
- RLS na wszystkich tabelach: dane widzi tylko rodzina; usuwanie członków i kopii tylko rodzic. Testy RLS: `supabase/tests/rls_test.sql`.
- Supabase w regionie UE.
- Teksty użytkownika w HTML przechodzą przez `esc()`.
- Dane medyczne dziecka (pomiary, zalecenia z wizyt) celowo poza repozytorium; wgrywane z pliku, synchronizowane tylko w bazie rodziny.
- Kopia zapasowa nie zawiera hasła.
- Usuwanie wiadomości tylko własnych, z potwierdzeniem; przywracanie kopii z kopią bezpieczeństwa.

## Ryzyka i zalecenia

| # | Prio | Problem | Zalecenie |
|---|---|---|---|
| 1 | W | Repozytorium i strona są publiczne; w **historii git** jest stara wersja pliku testowego z imieniem i pomiarami dziecka (poprawione w `0ac2cb3`, ale historia zostaje). | Ustawić repo jako prywatne albo przepisać historię (git filter-repo) – tylko za zgodą właściciela. |
| 2 | W | Hasło zapamiętane w `localStorage` (`zds.cred`) tylko zakodowane base64, nie zaszyfrowane. Ktoś z dostępem do odblokowanego telefonu/przeglądarki może je odczytać. | Polegać na odświeżaniu sesji Supabase (refresh token) zamiast trzymać hasło; w wersji natywnej – Keychain. |
| 3 | Ś | `supabase-js` ładowany z CDN w wersji `@2` (bez przypięcia wersji i bez SRI). Zmiana lub przejęcie CDN = kod w aplikacji. | Przypiąć dokładną wersję i dodać `integrity`, albo trzymać bibliotekę w `vendor/`. |
| 4 | Ś | PIN rodzica to tylko zasłona widoku w aplikacji (w `state`, bez weryfikacji po stronie bazy). Dziecko z dostępem do narzędzi programisty może zmienić dane w `family_data` (np. reguły monetek, prośby) – RLS pozwala każdemu członkowi rodziny na zapis. | Rozdzielić zapis wrażliwych kluczy (`_reward`, `_times`, `_doc_*`) na tabelę/politykę tylko dla rodzica. |
| 5 | Ś | Brak Content-Security-Policy. | Dodać CSP (`script-src 'self' cdn…`, `connect-src` Supabase), zmniejsza skutki ewentualnego XSS. |
| 6 | Ś | Zdjęcia posiłków jako base64 w `day_logs` (rozmiar, brak osobnych uprawnień). | Supabase Storage z prywatnym bucketem i RLS, miniatury. |
| 7 | N | Kod zaproszenia do rodziny – długość i ważność warto ograniczyć. | Ważność kodu, limit prób w `join_family`. |
| 8 | N | Brak usuwania konta i danych (wymóg App Store i RODO). | Etap 1 w `docs/APPSTORE_ROADMAP.md`. |

## Zasady na przyszłość

- Żadnych danych osobowych i medycznych w repo, commitach, testach i zrzutach ekranu.
- Nowa tabela = RLS + test w `supabase/tests/rls_test.sql`.
- Każdy nowy tekst użytkownika w HTML przez `esc()`.
