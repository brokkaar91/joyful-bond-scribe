# Zakelijke mailbox: Google Workspace (later)

Voor Geoff. Advies van 2026-12-19: Google Workspace Business Starter voor `hello@getscreenlimit.com`,
zodat mail niet meer via je privé-Gmail en Brevo loopt, en er later een AI op kan (Claude's Gmail-koppeling).
Brevo blijft de wachtlijstmails en studentencodes sturen. Reken op 30 minuten.

1. **Aanmaken:** workspace.google.com → Aan de slag → Business Starter (14 dagen gratis). Bedrijf
   `ScreenLimit`, "Alleen ik", Nederland. "Ik heb een domein": `getscreenlimit.com`. Account
   `geoff@getscreenlimit.com` (beheerder); `hello@` wordt een alias (één betaalde gebruiker).
2. **Domein bevestigen:** kies "Inloggen bij Cloudflare" als dat kan; anders de TXT-regel
   (`google-site-verification=…`) in Cloudflare → getscreenlimit.com → DNS → Records → Add record
   (Type TXT, Name @) en in Google op Verifiëren.
3. **Mail omzetten, vlak na elkaar:**
   1. Cloudflare → Email → Email Routing → Settings → Disable Email Routing (records verwijderen).
   2. DNS → Add record: Type MX, Name @, Mail server `smtp.google.com`, Priority 1.
   3. TXT-regel `v=spf1 …` aanpassen naar `v=spf1 include:_spf.google.com ~all`.
   4. Laat `brevo-code`, `_dmarc` en `google-site-verification` staan.
4. **Alias en ondertekening:** admin.google.com → Directory → Gebruikers → jezelf → alternatief adres
   `hello` (en eventueel `support`). Daarna Apps → Google Workspace → Gmail → E-mail verifiëren →
   Nieuw record genereren; zet `google._domainkey` als TXT in Cloudflare en klik Verificatie starten.
   In Gmail: Instellingen → Accounts → Verzenden als → `ScreenLimit <hello@getscreenlimit.com>`.
5. **Testen en opruimen:** mail van je privé-Gmail naar `hello@` komt in de nieuwe mailbox (tot een uur);
   een antwoord toont geen "via sendinblue" meer. Haal daarna in je privé-Gmail het oude "Verzenden als
   hello@" weg en zet het nieuwe account in de Gmail-app op je telefoon.

Laat Claude na stap 3 de DNS controleren.
