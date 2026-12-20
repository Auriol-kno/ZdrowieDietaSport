# TASKS – zadania

Statusy: TODO / IN_PROGRESS / BLOCKED / REVIEW / VERIFIED / RELEASED.

| ID | Zadanie | Status | Uwagi |
|---|---|---|---|
| ZDS-001 | Test na iPhonie: czat z klawiaturą, godziny posiłków, prośby o danie na dwóch telefonach | TODO | Właściciel |
| ZDS-002 | Potwierdzić z dietetykiem: miód (19.11 dozwolony, 03.12 zakazany), soki świeżo wyciskane, air fryer a „pieczenie z tłuszczem”, uzupełnienia w `rules.json` | TODO | Właściciel |
| ZDS-003 | Usunąć dane dziecka z historii git (stara wersja `supabase/tests/rls_test.sql`) albo ustawić repo jako prywatne | TODO | Wymaga zgody właściciela (przepisanie historii) |
| ZDS-004 | Konta dla każdego: samodzielna rejestracja, potwierdzenie e-mail, reset hasła, wybór „Tylko ja / Rodzina” | IN_PROGRESS | Konta testowe i onboarding w demo. Poczta i reset hasła wymagają usługi docelowej. |
| ZDS-005 | Usuwanie konta i danych w aplikacji (Apple 5.1.1(v)) | TODO | App Store, etap 1 |
| ZDS-006 | Dieta ogólna + własne zalecenia zamiast zasad jednego dziecka | TODO | App Store, etap 2 |
| ZDS-007 | Aplikacja natywna (Capacitor): powiadomienia o posiłkach, aparat, udostępnianie, trwały zapis | TODO | App Store, etap 3; potrzebny Mac z Xcode lub budowanie w chmurze |
| ZDS-008 | Polityka prywatności, regulamin, strona wsparcia, etykiety prywatności | TODO | App Store, etap 4 |
| ZDS-009 | Zabezpieczenia z `docs/SECURITY_AUDIT.md` (hasło w pamięci telefonu, wersja supabase-js z CDN, uprawnienia dziecka w `family_data`) | IN_PROGRESS | Sesje serwerowe w demo, podział uprawnień w ZDS-013. |
| ZDS-010 | Pomiary dziecka: kalendarz, wykres, źródło „lekarz / dom”, migracja 4 (tylko dodaje kolumny do `measurements`) | REVIEW | Zlecone ChatGPT, spec: `docs/HANDOFF_POMIARY_NOTATKI.md` |
| ZDS-011 | Odczyt wydruku z wagi (Tanita) ze zdjęcia, zawsze z potwierdzeniem | REVIEW | Zlecone ChatGPT; po ZDS-010 |
| ZDS-012 | Notatki ze skanów zaleceń (odczyt tekstu, zamazanie PESEL, propozycja zmian w zasadach) | REVIEW | Zlecone ChatGPT |
| ZDS-013 | Notatki, monetki i godziny w tabeli tylko dla rodzica (kopia, bez usuwania) | REVIEW | Zlecone ChatGPT; punkt 4 audytu |
| ZDS-014 | Interfejs PL / EN w demo i przełącznik u góry Ustawień | VERIFIED | Chromium i testy Node. iPhone pozostaje do sprawdzenia. |
| ZDS-015 | Nazwa VitaUp w nowym demo i metadanych PWA | VERIFIED | Identyfikator formatu 1 kopii zapasowej zachowany. |
| ZDS-016 | VitaUp odczytuje profile i dzienniki istniejących kont ZDS | REVIEW | Testy syntetyczne. Porównanie rodzinnych danych na iPhonie przed włączeniem zapisu. |
| ZDS-017 | Kompilacja iOS VitaUp w GitHub Actions i automatyzacja TestFlight | REVIEW | Pierwsza kompilacja w TestFlight 8.12 (tag `vitaup-testflight-4`). Nowa ikona jest na gałęzi wydania. Dalej: tag właściciela, test na iPhonie, `ITSAppUsesNonExemptEncryption`. |
| ZDS-018 | Paleta VitaUp i ikona A/02 w aplikacji iOS oraz PWA | VERIFIED | Cache `zds-v80`, testy Node oraz Chromium 390 × 844 w obu motywach i obu rolach. Podgląd Cloud używa przykładowych danych. |
| ZDS-019 | Jasny VitaUp, dieta dziecka na starcie, świadomy panel rodzica, rejestracja i demo | REVIEW | Cache `zds-v81`. Przetestowano odczyt ról, opóźnione pobranie danych rodzica, rejestrację na atrapie Auth, PL/EN i demo bez sieci. Test na iPhonie i potwierdzenie e-maila produkcyjnego pozostają do sprawdzenia. |
| ZDS-020 | Nawigacja panelu rodzica, motyw systemowy i parowanie telefonu dziecka | REVIEW | Cache `zds-v82`. Testy Node, Chromium 390 × 844 i odseparowana migracja przeszły. Wymagane wdrożenie migracji, wydanie TestFlight właściciela i próba aparatu na iPhonie. |

| ZDS-021 | VitaUp Sport Energy: nowy wygląd i nawigacja, funkcjonalne izolowane demo, zachowany odczyt ZDS | REVIEW | Tylko `release/vitaup`, bez migracji i bez zmian `main`; CI i iPhone do weryfikacji. |

| ZDS-022 | VitaUp lokalny dziennik i ekran startowy | REVIEW | Tylko release/vitaup. Testy CI i fizyczny iPhone; import kopii i ikona do uzupełnienia. |

| ZDS-023 | Aktualne przekazanie VitaUp do dalszej pracy | VERIFIED | `docs/VITAUP_HANDOFF_2026-12-11.md`, wpis `.ai/FROM_CHATGPT.md`, wskazówki w `CLAUDE.md`. Status z 11.12; po dalszych zmianach porównaj z kodem i uaktualnij. |

| ZDS-024 | VitaUp: nowy wygląd z wyeksponowaną motywacją (moneta dnia, seria, wyzwanie, poziomy, Twój tydzień, szybkie dodawanie) | REVIEW | Zaakceptowany projekt 11.12. Tylko `release/vitaup`, cache `zds-v94`, tag `vitaup-testflight-12`. Fizyczny iPhone do sprawdzenia. |

| ZDS-025 | App Store: materiały karty sklepu, usuwanie konta, automat wysyłki | REVIEW | Teksty i zrzuty w `fastlane/`, odpowiedzi do ankiet w `docs/VITAUP_APPSTORE_ZGLOSZENIE.md`. Po stronie właściciela: `supabase/vitaup/usuwanie-konta.sql`, konto testowe recenzenta, decyzja o czacie (4+ czy 13+), tag TestFlight 12, obie ankiety w App Store Connect. |
| ZDS-026 | VitaUp: rejestracja działa od początku do końca (komunikaty błędów, automatyczna rodzina dla nowego konta) | REVIEW | Cache `zds-v97`. Właściciel: włączyć „Allow new users to sign up” (i na testy wyłączyć „Confirm email” albo podłączyć SMTP), tag TestFlight 14, test na iPhonie. |
| ZDS-027 | VitaUp Soft Pro: nowy wygląd (jasny/ciemny), cztery pierścienie z higieną dnia, Mój sen, Licznik treningowy, skarbonka, jasne ekrany startowe | REVIEW | Cache `zds-v98`. Właściciel: tag TestFlight 14 i test na iPhonie (dźwięk licznika, tarcza snu, przejścia z pierścieni). EN dla nowych etykiet do uzupełnienia. |

| ZDS-026 | VitaUp: lista zamówiona 13.12 (sesja „zapamiętaj mnie”, timer z pauzą i dźwiękiem, kapsel „dodaj posiłek” przy porze posiłku, jeden wygląd u rodzica, zakres dat w raporcie, kilka dań w posiłku, podpowiedzi dań, budzik, częściowe rozliczenie monet, wybór dania na dziś, edytowalna baza potraw i planowanie na 2 dni, propozycje dań) | REVIEW | Spis i kolejność: `docs/VITAUP_BACKLOG_2026-12-13.md`. Wygląd kapsla zatwierdzany osobno. |
| ZDS-030 | VitaUp: przypomnienie o porze posiłku z wyborem dźwięku i wyłącznikiem + karta App Store o zdrowych nawykach | REVIEW | Wydanie 25, cache `zds-v114`. Powiadomienia iOS przez `VitaUpAlarm.setMeals`; w przeglądarce sygnał tylko przy otwartej aplikacji. |
| ZDS-029 | VitaUp 1.1 po teście na iPhonie: podpowiedzi pod polem, wybór dania w karcie posiłku, plan rodzica na dowolny dzień, pomiary u rodzica, „Zaproponuj na jutro” | REVIEW | Wydanie 24, cache `zds-v113`. Testy Node i Chromium 430×932 (także udawany panel rodzica). |
| ZDS-028 | VitaUp 1.1: zapamiętane logowanie, licznik z dźwiękiem i bez wygaszania, kapsel posiłku, kilka dań, plan na 3 dni z bazą potraw, budzik, zakres raportu, rozliczenie częściowe, panel rodzica w nowym wyglądzie | REVIEW | Wydane: `a8387a4`, tag `vitaup-testflight-23`, wysłane do App Store Connect 13.12. Funkcje SQL uruchomione. Zostaje test na iPhonie. |
| ZDS-031 | Wydruk dla dietetyka z dziennym podsumowaniem energii | REVIEW | Raport PL/EN na gałęzi wydania. Do zrobienia: test AirPrint na iPhonie. |

## ZDS-032 · Mój sen: ciekawostki, podróż przez noc, wycisz się (20.12)
- [x] Biblioteka 36 ciekawostek ze źródłami, wyszukiwarka, tematy
- [x] Karta „Podróż przez noc”
- [x] „Wycisz się” – 4 ćwiczenia
- [x] Wieczór / Poranek, obserwacje w panelu rodzica
- [ ] Akceptacja podglądu przez właściciela, potem scalenie do `release/vitaup` i TestFlight (wersja 1.5 – 1.4 zgłoszona? sprawdzić pociąg)
- [ ] Do decyzji: synchronizacja snu z rodziną (dziś sen jest tylko na telefonie, na którym go wpisano, więc panel rodzica widzi tylko wpisy z tego telefonu)
- [ ] Tłumaczenie treści ciekawostek na angielski (teraz tylko po polsku)
