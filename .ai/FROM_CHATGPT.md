# FROM_CHATGPT – przekazania od ChatGPT

Tu ChatGPT (lub inny agent spoza Claude) zostawia przekazania dla kolejnego wykonawcy. Format: `.ai/HANDOFF_TEMPLATE.md`. Najnowsze na górze.

_Na dzień 2026-12-07 brak wpisów: dotychczasowa praca nad aplikacją była prowadzona z Claude._

## 2026-12-08 · Codex · ZDS-010–013

- **Cel:** prywatna historia pomiarów i notatki po wizytach, z miejscowym OCR.
- **Gałęzie:** `feature/zds-010-pomiary`, `feature/zds-011-ocr-tanita`, `feature/zds-012-notatki-ocr`, `feature/zds-013-dane-rodzica`. PR-y do main mają narastający zakres, w kolejności z handoffu.
- **Zmiany:** kalendarz i wykresy, synchronizacja pomiarów, idempotentne kopiowanie pomiarów z notatek, OCR potwierdzany przez rodzica, redakcja identyfikatorów oraz odseparowanie notatek i ustawień rodzica.
- **Migracje po akceptacji:** najpierw `supabase/migracja-4-pomiary.sql`, następnie `supabase/migracja-5-dane-rodzica.sql`. Migracja 5 wymaga wdrożenia zgodnego klienta wraz z migracją: starszy klient dziecka nie odczyta archiwalnego `prof`.
- **Testy:** testy Node oraz RLS na bazie testowej PostgreSQL/PGlite. Fizyczny iPhone i produkcyjna baza pozostają poza weryfikacją.
- **Cache:** `zds-v74`.
- **Status:** REVIEW.

## 2026-12-08 · Codex · Demo rodzinne

- **Gałąź:** `demo/zds-rodzina-qr`. Zawiera ZDS-010–013 i oddzielny interfejs kont testowych z API demo.
- **Zakres:** wybór przestrzeni, dodawanie osób, zaproszenia kodem i QR, sesje w ciasteczkach, role i izolacja rodziny. Demo wymaga dedykowanego prywatnego Vercel Blob. Lokalnie korzysta z osobnego pliku poza repo.
- **KlasaUP 4:** przegląd `v2/src/core/sync.ts` i `v2/src/syncUI.tsx` w `7e513fe`. W ZDS role są przypisywane do konkretnego profilu, a zaproszenie ma 24 godziny ważności. Demo używa loginów testowych bez poczty i ciasteczek zarządzanych przez serwer.
- **Uruchomienie i wdrożenie:** `docs/DEMO_RODZINA.md`. Nigdy nie kieruj demo do produkcyjnej bazy.
- **Testy:** `npm test`, test RLS na PostgreSQL/PGlite.
- **Cache:** `zds-v75`.
