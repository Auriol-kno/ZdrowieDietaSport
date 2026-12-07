# Baza produktów, przepisów i napojów

Stan: 2026-12-07. Źródło zasad: zalecenia dietetyka dzieci z 19.11.2026 (dieta ubogoenergetyczna 1750 kcal) i 03.12.2026 (niski indeks glikemiczny do 55).

## data/rules.json – zasady diety

- `dieta`: {"kcal": 1750, "posilki": 5, "odstep_h": "3,5-4", "woda_l": 2, "owoce_do_godziny": 16, "ig_max": 55}
- `kategorie`: listy `dozwolone` / `ograniczone` / `zakazane` (status: ok / lim / no).

| Kategoria | Dozwolone | Ograniczone | Zakazane |
|---|---|---|---|
| Produkty zbożowe | 18 | 7 | 21 |
| Mięso, ryby, jaja | 8 | 1 | 16 |
| Mleko i produkty mleczne | 9 | 4 | 13 |
| Tłuszcze | 11 | 1 | 6 |
| Warzywa, przetwory z warzyw | 35 | 7 | 5 |
| Owoce | 11 | 11 | 13 |
| Cukier, słodycze, desery | 2 | 3 | 17 |
| Przyprawy | 34 | 12 | 6 |
| Napoje | 7 | 2 | 8 |

- `uzupelnienia` (10): pozycje dopisane poza zaleceniami albo zmienione między wizytami, z uwagą „do potwierdzenia u dietetyka” (np. miód: dozwolony 19.11, zakazany 03.12).
- `ig` (94 produktów): przybliżony indeks glikemiczny z tabel IG (produkty gotowane, typowe porcje). Orientacyjnie, nie do celów medycznych.

### Dopasowanie (recipes.js)

`matchRule()` szuka produktu: dokładnie, po rdzeniu (odmiany: jabłko/jabłka), po podciągu i pierwszym słowie; przymiotniki kolorów mapowane na „papryka X”. Gdy pasuje kilka reguł, wygrywa ostrożniejsza ocena. Nieznane produkty: „zależy od rodzaju / zapytaj”.

## data/recipes.json – przepisy (140)

- Rodzaje: dania 98, przekąski 36, napoje 6.
- `dieta`: `ubogo` (122) – przepisy z okresu diety ubogoenergetycznej; `ig` (18) – przepisy według zaleceń niskiego IG.
- Pola: `id`, `name`, `kat`, `czas`, `kcal` (szacunek na porcję), `porcje`, `posilki`, `urz` (`tm6`, `af`), `skladniki` (`n`, `q`, `u`, `rule`, `drobny`, `neutral`), `kroki` (`t`, `urz`, `ust`, `sek` – minutnik), `opis`, `uwagi`.
- Każdy składnik musi mieć regułę w `rules.json` (test `tests/recipes.test.js`), przepisy `ig` muszą mieć niski IG.
- **IG przepisu** = najwyższy IG składnika węglowodanowego (bez przypraw i ilości na łyżeczkę): niski ≤ 55, średni 56–69, wysoki ≥ 70. Przy wysokim IG aplikacja podpowiada zamianę (np. kasza jaglana → gryczana albo pęczak).
- Źródło: `tools/gen_recipes.py` (uruchom, potem testy).

## data/napoje.json – napoje (13)

Szybkie napoje do dziennika z oceną; Mleko 2% pierwsze. Kawa tylko dla dorosłych.

## Własne przepisy i wpisy rodziny

Przepisy rodziny (`c-…`) i wpisy dziecka są w `state` i `family_data`, oceniane tymi samymi zasadami. Kcal przy wpisach: z przepisu, wpisane ręcznie albo szacowane (`estKcal`).

## Zmiana zaleceń po wizycie

1. Dopisz/przenieś produkty w `rules.json` (zachowaj starsze w `uzupelnienia`, jeśli się zmieniły).
2. Zaktualizuj przepisy w `tools/gen_recipes.py`, uruchom generator.
3. `node tests/recipes.test.js`.
4. Notatkę z wizyty (pomiary, zalecenia imienne) wgraj w aplikacji jako plik – **nie** do repo.
