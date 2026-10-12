# Het account aanzetten (Google en e-mailcode, Supabase in de EU)

Voor het Premium-aanbod vraagt de app of iemand een account wil: met Google, of met een code per
e-mail. Overslaan mag altijd. Het account bewaart alleen het e-mailadres, een account-id, of iemand
"Send me tips and news by e-mail" aanvinkte (standaard uit) en de taal. Nooit schermtijd of apps.

**Zolang de sleutels hieronder niet in EAS staan, ziet niemand iets van het account.** Het
onboardingscherm en de rij "Account" in Instellingen verschijnen pas in een build met de sleutels.

Reken op ongeveer een uur. Je hebt nodig: een Supabase-account, het Google Cloud-project waar ook je
Play Console aan hangt (of een nieuw), je Brevo-account en een terminal in de projectmap.

## 1. Supabase-project in de EU (10 minuten)

1. Ga naar [supabase.com/dashboard](https://supabase.com/dashboard) en maak een account.
2. **New project**. Naam `screenlimit`. Region: **Central EU (Frankfurt)**. Kies een sterk
   databasewachtwoord en bewaar het in je wachtwoordmanager (niet in de code, niet in de chat).
3. Ga na het aanmaken naar **Project Settings → API** (of "Data API"). Je hebt twee dingen nodig:
   - **Project URL**, zoiets als `https://abcdefgh.supabase.co`
   - de **anon public** key (lange tekst die met `eyJ` begint, of een "publishable" key die met
     `sb_publishable_` begint). Deze sleutel zit straks in de app en is niet geheim; de
     beveiliging zit in de database-regels uit stap 5.
   - De **service_role** / **secret** key heb je **niet** nodig. Die nooit ergens invullen.
4. **Organization settings → Legal documents**: onderteken de verwerkersovereenkomst (DPA). Dat
   is nodig voor de AVG, omdat Supabase e-mailadressen voor jou bewaart.

## 2. Inloggen met een code per e-mail (15 minuten)

1. **Authentication → Sign In / Providers → Email**: aan. Laat "Confirm email" aan.
2. **Authentication → Emails → Templates**. Pas deze twee aan, zodat er een code in de mail staat
   in plaats van alleen een link:
   - **Magic Link** (voor wie al een account heeft)
   - **Confirm signup** (de eerste keer)

   Onderwerp: `Your ScreenLimit code: {{ .Token }}`. Tekst bijvoorbeeld:

   ```html
   <h2>Your ScreenLimit code</h2>
   <p>Type this code in the app:</p>
   <p style="font-size:28px;font-weight:700;letter-spacing:4px">{{ .Token }}</p>
   <p>It works for 10 minutes. Didn't ask for it? Then ignore this e-mail.</p>
   <p>Je code voor ScreenLimit staat hierboven. Niet aangevraagd? Negeer deze mail dan.</p>
   ```

3. **Authentication → Sign In / Providers → Email**: zet **Email OTP Expiration** op `600`
   (10 minuten) en **Email OTP Length** op `6`.
4. **Eigen mailserver (verplicht voor echt gebruik).** De ingebouwde mailer van Supabase stuurt
   maar een paar mails per uur en alleen naar teamleden. Gebruik Brevo, dat je al hebt:
   - In Brevo: **SMTP & API → SMTP**. Noteer de *SMTP login* en maak een **SMTP key**.
   - Zorg dat je domein `getscreenlimit.com` in Brevo geverifieerd is (Senders & Domains), anders
     komen de mails in spam.
   - In Supabase: **Authentication → Emails → SMTP Settings** → aan:
     - Sender email: `hello@getscreenlimit.com`, sender name: `ScreenLimit`
     - Host: `smtp-relay.brevo.com`, port: `587`
     - Username: je Brevo SMTP login, password: de SMTP key
   - **Authentication → Rate Limits**: zet "emails sent per hour" op bijvoorbeeld `100`.

## 3. Inloggen met Google (20 minuten)

Je maakt in Google Cloud twee soorten "OAuth clients": één **Web** client (die gebruikt Supabase om
het Google-bewijs te controleren) en **Android** clients (die vertellen Google dat het echt jouw app
is). Zonder de Android clients zegt Google "DEVELOPER_ERROR".

1. Ga naar [console.cloud.google.com](https://console.cloud.google.com) en kies of maak het project.
2. **Google Auth Platform → Branding** (vroeger "OAuth consent screen"):
   - App name `ScreenLimit`, support e-mail `hello@getscreenlimit.com`
   - Authorized domain `getscreenlimit.com`, privacybeleid
     `https://getscreenlimit.com/privacy`, voorwaarden `https://getscreenlimit.com/terms`
   - Audience: **External**, en zet hem op **In production**. De app vraagt alleen `email`,
     `profile` en `openid`; daarvoor is geen extra controle door Google nodig.
3. **Clients → Create client → Web application**. Naam `ScreenLimit Supabase`. Geen adressen
   invullen. Kopieer de **Client ID** (eindigt op `.apps.googleusercontent.com`) en het
   **Client secret**.
4. **Clients → Create client → Android**, twee keer:
   - Package name: `com.getscreenlimit.app`
   - SHA-1, eerst die van **EAS** (voor testbuilds die je zelf installeert): voer
     `npx eas credentials` uit → Android → production → kopieer de **SHA1 Fingerprint**.
   - Daarna een tweede Android client met de SHA-1 van **Google Play**: Play Console →
     ScreenLimit → **Test and release → App integrity → App signing** → *App signing key
     certificate* → SHA-1. Builds die via Google Play binnenkomen (ook interne test) zijn
     met die sleutel ondertekend.
5. In Supabase: **Authentication → Sign In / Providers → Google** → aan:
   - Client IDs: de **Web** Client ID uit stap 3
   - Client Secret: het secret uit stap 3
   - Opslaan. (De Android client IDs hoef je hier niet in te vullen.)

## 4. De sleutels aan de build geven (5 minuten)

In een terminal in de projectmap (vervang de waarden door die van jou):

```
npx eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://JOUWPROJECT.supabase.co --environment development --environment preview --environment production --visibility plaintext
npx eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value JOUW_ANON_KEY --environment development --environment preview --environment production --visibility plaintext
npx eas env:create --name EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID --value JOUW_WEB_CLIENT_ID.apps.googleusercontent.com --environment development --environment preview --environment production --visibility plaintext
```

- Gebruik de **Web** Client ID, niet een Android Client ID.
- Laat je `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` weg, dan werkt alleen de e-mailcode en is de
  Google-knop er niet.
- Zet deze waarden nooit in de code of in een chat; alleen in EAS.

## 5. De database klaarzetten (2 minuten)

1. Supabase → **SQL Editor → New query**.
2. Plak de hele inhoud van `supabase/migrations/0001_accounts.sql` en klik **Run**.
3. Controleer onder **Table Editor** dat de tabel `profiles` er staat, met een groen slotje
   ("RLS enabled").

Dit maakt de tabel met de e-mailkeuze, de regels dat iedereen alleen zijn eigen rij ziet, en de
functie waarmee "Delete my account" in de app het account echt verwijdert.

## 6. Een nieuwe build en testen

1. Maak een nieuwe build (`npm run build:apk`, of via Google Play voor de interne test).
2. Zie hieronder voor wat je op je telefoon test.
3. Werk vóór de release het Data Safety-formulier bij: `docs/PLAY-RELEASE.md`, "Als het
   account aangaat".

### Testen op je telefoon

1. Wis de app-gegevens (of installeer opnieuw) en loop de onboarding door. Na "Ready" komt
   **Save your spot**.
2. Tik **Later**: je gaat door naar Premium, zonder account. Alles werkt.
3. Opnieuw, nu met **e-mail**: vul je adres in → "Send me a code" → de mail komt binnen (kijk ook
   in spam) → typ de code → je gaat door naar Premium.
   - Probeer een verkeerde code: de app zegt dat de code niet klopt.
   - "Send again" kan pas na 60 seconden.
4. Instellingen → **Account**: je ziet je e-mailadres. Zet "Tips and news by e-mail" aan en uit.
   In Supabase → Table Editor → `profiles` zie je `marketing_opt_in` meeveranderen.
5. **Sign out**, en log opnieuw in met **Google**. Je kiest je Google-account in het venster van
   Android.
6. **Delete my account** → bevestigen. In Supabase → Authentication → Users is je account weg.

### Als het niet werkt

| Wat je ziet | Wat er mis is |
|---|---|
| Geen scherm "Save your spot" en geen rij "Account" | De sleutels staan niet in EAS, of de build is van voor stap 4 |
| Google-knop doet niets of geeft een fout | SHA-1 van deze build staat niet bij een Android client (stap 4 van deel 3), of de Web Client ID in EAS klopt niet |
| Er komt geen mail | Eigen SMTP (stap 2.4) niet ingesteld, of het domein is niet geverifieerd in Brevo |
| In de mail staat een link en geen code | De templates uit stap 2.2 missen `{{ .Token }}` |
| "Delete my account" geeft een fout | De SQL uit deel 5 is niet uitgevoerd |

## De mails sturen

De app stuurt zelf geen nieuwsbrief. Wie "Send me tips" aanvinkte, vind je met de query onderaan
`supabase/migrations/0001_accounts.sql`. Zet die lijst in Brevo en stuur je mails daar; elke mail
heeft een afmeldlink. Haal regelmatig opnieuw op, want mensen kunnen het vinkje in de app uitzetten.
Je aankopen (RevenueCat) zijn niet aan het account gekoppeld.
