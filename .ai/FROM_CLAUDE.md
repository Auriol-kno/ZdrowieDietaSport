# FROM_CLAUDE – przekazania od Claude

Najnowsze na górze. Format: `.ai/HANDOFF_TEMPLATE.md`.

## 2026-12-07 · Claude · zlecenie dla ChatGPT: ZDS-010 … ZDS-013

- **Cel:** pomiary dziecka w panelu rodzica (kalendarz, wykres, „dane z badania u lekarza” vs „pomiar w domu”), odczyt wydruku z wagi ze zdjęcia, notatki ze skanów zaleceń, przeniesienie danych rodzica do tabeli tylko dla rodzica.
- **Specyfikacja:** `docs/HANDOFF_POMIARY_NOTATKI.md` (zakres, model danych, migracje, zasady prywatności, kryteria odbioru).
- **Stan wyjściowy:** `main` @ `e7652d5`, cache `zds-v70`. Tabela `measurements` istnieje (RLS tylko rodzic), nieużywana. Notatki od lekarza: `lekarz.js`, `state.docInfo`, sync `prof._doc_<id>`.
- **Nie zmieniaj bez zgody właściciela:** ustaleń z `AGENTS.md`; nie usuwaj danych; nie wpisuj danych dziecka do repo.
- **Kolejność:** ZDS-010 → ZDS-011 → ZDS-012 → ZDS-013 (każde osobny PR).
- **Status:** TODO (zlecone).

## 2026-12-07 · Claude (claude.ai, sesja z dostępem do repo) · podsumowanie prac 20.11–07.12

- **Cel:** rodzinna aplikacja diety dziecka według zaleceń dietetyka (wizyty 19.11 i 03.12.2026), używana na iPhone'ach całej rodziny.
- **Zrobione:** 73 commity na `main` (lista w `.ai/CHANGELOG.md`). Najważniejsze etapy:
  1. 20.11 – szkielet PWA, zasady diety jako dane, synchronizacja Supabase z RLS, przepisy TM6/air fryer, plan tygodnia, zakupy.
  2. 21–22.11 – logowanie e-mail + hasło, telefon dziecka, propozycje dań, zdjęcia posiłków, raport XLSX, motywy, wspólne dane rodziny (`family_data`), autologowanie.
  3. 23–24.11 – kcal przy wpisach, monetki motywacyjne z regułami rodzica.
  4. 27.11 – kopie zapasowe, kalendarz w nagłówku, czat rodzinny, tryb rodzica z PIN-em, podgląd cudzego profilu.
  5. 02–05.12 – dziennik wstecz, panel rodzica z podglądem dziecka, „Info od lekarza – dieta”, niski IG (zalecenia 03.12), „Dania dla mnie”, godziny posiłków.
- **Testy:** `node tests/recipes.test.js`, `node tests/sync.test.js` (przechodzą); UI sprawdzane w Chrome/Playwright 390×844. **Nie** testowane przez Claude na fizycznym iPhonie.
- **Ograniczenia / ryzyka:** `docs/SECURITY_AUDIT.md`. Dane medyczne dziecka celowo poza repo.
- **Następny krok:** `docs/APPSTORE_ROADMAP.md`, etap 1 (konta, usuwanie konta). Zadania: `.ai/TASKS.md`.
- **Generator przepisów:** `tools/gen_recipes.py` (dodany do repo 07.12) tworzy `data/recipes.json`. Zmieniaj przepisy w generatorze i uruchom `python3 tools/gen_recipes.py`, potem testy.
