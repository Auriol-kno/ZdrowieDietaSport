# E-maile kont: nowe hasło i potwierdzenie

Wbudowana poczta Supabase wysyła tylko na adresy zespołu projektu (2 wiadomości na godzinę), a szablonów nie da się w niej zmienić. Dlatego potrzebny jest własny SMTP. Hasła SMTP nie zapisujemy w repozytorium.

1. Supabase → Authentication → Emails → SMTP Settings: włącz własny SMTP. Dla Gmaila: `smtp.gmail.com`, port `465`, użytkownik to pełny adres, hasło to „hasło do aplikacji” z konta Google (wymaga weryfikacji dwuetapowej).
2. Authentication → Emails → Templates → **Reset password**, treść: `<h2>VitaUp</h2><p>Kod do ustawienia nowego hasła:</p><h1>{{ .Token }}</h1><p>Jeśli to nie Ty, zignoruj tę wiadomość.</p>`
3. Ten sam ekran → **Confirm sign up**: `<h2>VitaUp</h2><p>Kod potwierdzający konto:</p><h1>{{ .Token }}</h1>`

W aplikacji: `ZdsSync.sendReset`, `resendConfirm`, `confirmCode`, `setPassword` (`sync.js`) i ekrany `reset`, `reset-code`, `confirm` (`vuCodeInline`).
