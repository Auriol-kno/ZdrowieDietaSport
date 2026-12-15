# Praca nad VitaUp

Najpierw przeczytaj `AGENTS.md`, pełny stan aplikacji `docs/VITAUP_STAN_APLIKACJI.md` oraz aktualne przekazanie `docs/VITAUP_HANDOFF_2026-12-13.md`. Następnie sprawdź najnowszy commit `release/vitaup` i kod. `.ai/FROM_CHATGPT.md` zawiera wpis z 11 grudnia. Starsze wpisy w `.ai/STATE.md` i `docs/VITAUP_IOS.md` są historią, a nie aktualną specyfikacją funkcji.

Po każdej zmianie dopisz wpis do `.ai/CHANGELOG.md` i zaktualizuj `.ai/STATE.md` / `.ai/TASKS.md` w zakresie dotyczącym tej zmiany.

VitaUp rozwijaj na gałęzi od `release/vitaup`. `main` jest osobną, działającą PWA ZDS; nie scalaj całego VitaUp do `main`. Nie zapisuj sekretów ani rzeczywistych danych rodziny w repo i zrzutach. Po zmianach uruchom `npm test`, sprawdź pakiet iOS oraz pokaż podgląd na danych fikcyjnych. Tag TestFlight lub zgłoszenie do App Store wymagają osobnej weryfikacji konkretnego wydania.
