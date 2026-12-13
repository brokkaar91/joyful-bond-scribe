# De ScreenLimit-website

De marketingsite voor **getscreenlimit.com**: Engels op `/`, Nederlands op `/nl/`.
Gebouwd met Astro, statisch, gehost op **Cloudflare Pages**. De wachtlijst loopt via
**Brevo** met dubbele bevestiging (double opt-in).

- Geen cookies, geen trackers, geen cookiebanner nodig.
- Eén toegestane extra: **Cloudflare Web Analytics** (cookieloos, alleen totalen).
- Lettertypes staan op de site zelf; er gaat niets naar Google Fonts.

## Wat waar staat

| Wat | Waar |
|---|---|
| Alle teksten (EN + NL) van de homepage | `src/i18n/site.ts` |
| Homepage-opbouw (secties) | `src/components/site/Home.astro` |
| Privacy, voorwaarden, contact, verwijderen | `src/components/site/*Page.astro` |
| Wetenschapspagina | `src/components/site/SciencePage.astro`, data uit de app (`src/data/facts.json`) |
| App-screenshots (EN + NL) | `src/assets/screens/{en,nl}/` |
| Wachtlijst-server | `functions/api/waitlist.js` (via `worker/index.js`) |
| Uitnodigingen tellen | `functions/api/referral.js`, `server/referral.js` |
| Gratis 7-dagenplan (teksten) | `src/i18n/plan.ts` |
| Beveiligingsheaders | `public/_headers` |
| Deelafbeeldingen (social) | `public/og-en.png`, `public/og-nl.png` |

## Lokaal bekijken

```bash
cd website
npm install
npm run dev        # http://localhost:4321  (de wachtlijst werkt hier niet: die draait op Cloudflare)
npm run build      # maakt dist/
npm test           # test de wachtlijst en de uitnodigingen
npm run check      # typecontrole
```

## Live zetten (Cloudflare Worker "joyful-bond-scribe")

De site draait als Cloudflare **Worker** met de naam `joyful-bond-scribe`, die
**getscreenlimit.com** vasthoudt. Cloudflare bouwt hem automatisch (**Workers Builds**)
bij elke push naar `main`:

- `wrangler.jsonc` beschrijft de Worker: de statische site uit `dist/`, plus
  `worker/index.js` voor de twee formulieren (`/api/waitlist`, `/api/referral`).
- De naam in `wrangler.jsonc` moet `joyful-bond-scribe` blijven, anders bouwt Cloudflare
  een andere Worker dan die aan het domein hangt.
- Zelf live zetten vanaf je computer kan ook: `cd website && npm run deploy`
  (vraagt eenmalig om in te loggen bij Cloudflare).
- Lokaal testen zoals op Cloudflare: `npm run build && npx wrangler dev`.

Zonder Brevo-sleutel draait de wachtlijst in **testmodus**: het formulier zegt dan
"Testmodus: er is niets opgeslagen". Zo kun je alles eerst rustig bekijken.

## De wachtlijst koppelen aan Brevo

1. Maak een gratis account op [brevo.com](https://www.brevo.com) (Europees, Frankrijk).
2. **Contacts → Lists → Add a list:** noem hem bijvoorbeeld `Waitlist`. Noteer het **lijst-id**.
3. **Contacts → Settings → Contact attributes:** maak deze vier aan:
   - `PLATFORM` (Text) — `android` of `iphone`
   - `LANGUAGE` (Text) — `en` of `nl`
   - `BETA` (Boolean) — wil de bèta testen
   - `SOURCE` (Text) — welk formulier (`hero` of `final`)
4. **Campaigns → Templates → New template** en kies het type **Double opt-in (DOI)**. Maak er
   twee: één Engelse en één Nederlandse. De bevestigingsknop moet de link `{{ doubleoptin }}`
   gebruiken (dat vult Brevo zelf in). Noteer van allebei het **template-id**.
5. **SMTP & API → API keys → Generate a new API key.** Kopieer de sleutel (je ziet hem maar één keer).
6. Terug in Cloudflare: **Workers & Pages → joyful-bond-scribe → Settings → Variables and Secrets → Add**:
   - `BREVO_API_KEY` = de sleutel (kies **Encrypt / Secret**)
   - `BREVO_LIST_ID` = het lijst-id
   - `BREVO_TEMPLATE_EN` = het Engelse template-id
   - `BREVO_TEMPLATE_NL` = het Nederlandse template-id
   - Optioneel `BREVO_TEMPLATE_DE` en `BREVO_TEMPLATE_FR` = Duitse en Franse templates. Zolang ze er niet zijn, krijgen Duitse en Franse aanmeldingen de Engelse mail.
7. Klaar: een geheim werkt direct, zonder nieuwe build.
8. Test: vul je eigen adres in, klik de link in de mail, en je komt uit op
   `/waitlist/confirmed`. In Brevo staat je adres dan in de lijst.

Brevo moet ook weten dat je mag mailen vanaf je domein: **Senders, Domains & Dedicated IPs →
Domains → Add a domain** en zet de DNS-regels die Brevo toont (in Cloudflare → DNS). Dat kan pas
als je e-mailadres er is.

## Beveiliging van de formulieren

De Worker weigert al: formulieren van andere websites, verzoeken die geen POST zijn en
te grote verzoeken. Daarnaast staat er een limiet in `wrangler.jsonc` (`LIMITER`): hooguit
5 keer per minuut per bezoeker per formulier, zodat niemand bevestigingsmails naar vreemden
kan laten sturen. Die gaat vanzelf mee bij elke publicatie. Wil je er een extra slot op,
ook voor bots die van IP wisselen, zet dan ook deze regel aan in Cloudflare:

1. Cloudflare → **getscreenlimit.com → Security → WAF → Rate limiting rules → Create rule**.
2. Naam: `Wachtlijst`. Als: **URI Path** *starts with* `/api/`.
3. Limiet: **5 verzoeken per 1 minuut**, per IP-adres. Actie: **Block** voor 1 minuut.
4. **Deploy**. (Het gratis abonnement heeft één zo'n regel; dit is de beste plek ervoor.)

## Zien waar aanmeldingen vandaan komen (links per kanaal)

Zet achter elke link die je deelt `?src=` met een naam van het kanaal. Brevo bewaart die in
`SOURCE`, samen met het formulier (bijv. `hero/instagram`).

| Waar | Link |
|---|---|
| Instagram-bio | `https://getscreenlimit.com/nl/?src=instagram` |
| TikTok-bio | `https://getscreenlimit.com/nl/?src=tiktok` |
| LinkedIn-post | `https://getscreenlimit.com/?src=linkedin` |
| Gratis plan in een post | `https://getscreenlimit.com/nl/plan/?src=instagram` |

Gedeeld vanuit de app komt binnen als `…/share`. Aanmeldingen vanuit de app zelf als
`app-challenge` of `app-report`. In Brevo: **Contacts → filter op SOURCE**.

## Uitnodigingslinks (3 vrienden = een maand Premium)

Wie zich bevestigt, ziet op de bevestigingspagina een eigen link. Meldt een vriend zich via
die link aan en bevestigt die vriend de aanmelding, dan telt dat mee. Zo aanzetten:

1. Brevo → **Contacts → Settings → Contact attributes**, maak aan:
   - `REFERRED_BY` (Text) — wie deze persoon uitnodigde
   - `REF_LINK` (Text) — de eigen uitnodigingslink (kun je in mails gebruiken als `{{ contact.REF_LINK }}`)
   - `REFERRALS` (Number) — hoeveel bevestigde vrienden
   - `REF_CREDITED` (Boolean) — intern: of deze persoon al is meegeteld
2. Cloudflare → **Workers & Pages → joyful-bond-scribe → Settings → Variables and Secrets → Add**:
   `REFERRAL_SECRET` = een lange willekeurige tekst (kies **Encrypt / Secret**). Verander deze
   nooit meer: oude links werken dan niet meer.

Zonder `REFERRAL_SECRET` werkt alles gewoon, alleen zonder uitnodigingslinks.

### Studentencheck (`/api/student`)

De studentenprijs verschijnt pas na een code op een school-mailadres. Nodig in Cloudflare
(**Workers & Pages → joyful-bond-scribe → Settings → Variables and Secrets**):
`BREVO_API_KEY` (dezelfde als de wachtlijst) en `STUDENT_SECRET` (een lange willekeurige
tekst, **Secret**; zonder deze wordt `REFERRAL_SECRET` gebruikt). Brevo moet het domein
getscreenlimit.com bevestigd hebben, zodat mail van `hello@getscreenlimit.com` aankomt.
**Eén schooladres, één keer** (optioneel, aangeraden): maak in Cloudflare een D1-database
`screenlimit-students` (**Storage & Databases → D1 → Create**, locatie **EU**) en geef Claude het
*Database ID*. Dat komt in `wrangler.jsonc` als binding `STUDENT_DB`; de tabel maakt de Worker zelf.
Zonder deze database werkt de check ook, maar kan één adres op meer telefoons gebruikt worden.
Scholenlijst: `server/school-domains.js`, gemaakt door `node scripts/build-school-domains.mjs`
uit de open Hipo-lijst plus `scripts/school-domains-extra.txt` (Nederlandse en Belgische
hogescholen en mbo's). Mist er een school: zet het domein in dat bestand en draai het script.

**Beloning uitdelen bij de lancering:** Brevo → Contacts → filter `REFERRALS` groter dan of
gelijk aan 3 → exporteer. Maak in de Play Console per persoon een promotiecode voor een maand
Premium (**Monetize → Promo codes**) en mail die.

## Vrienden uitnodigen vanuit de app (3 · 5 · 10 vrienden)

In de app staat **Instellingen → Vrienden uitnodigen**. 3 vrienden = een maand Premium, 5 = een
jaar, 10 = levenslang. Een vriend telt pas na het instellen en 3 dagen gebruik. De server telt en
zet Premium zelf aan via RevenueCat. Zo aanzetten:

1. RevenueCat → **Project settings → API keys → + New secret API key**. Kies **v1**, geef hem een
   naam (bijv. `website-invites`) en kopieer de sleutel (begint met `sk_`). Plak hem **nergens**
   anders dan in stap 2, en nooit in een chat.
2. Cloudflare → **Workers & Pages → joyful-bond-scribe → Settings → Variables and Secrets → Add**:
   `REVENUECAT_SECRET` = die sleutel (kies **Encrypt / Secret**).
3. `REFERRAL_SECRET` (hierboven) moet ook bestaan.
4. In RevenueCat moet het entitlement `premium` heten (zoals in de app).

Zonder deze twee geheimen toont de app geen uitnodigingskaart. De link is
`getscreenlimit.com/i/<code>` en stuurt door naar Google Play.

## Detox Together (staat aan in de testbuild)

Vriendengroepen om samen te minderen (docs/DECISIONS.md, 2026-10-12). Staat in de app uit
(`DETOX_TOGETHER_ENABLED` in `src/config/features.ts`). Zonder database antwoorden alle
`/api/detox/*`-adressen `{ "ok": false, "error": "off" }`, dus er kan niets misgaan.

Wat er op de server staat: per Groep de naam, de weddenschap (alleen tekst) en per persoon een
anoniem id (onherleidbaar, per Groep anders), de gekozen naam, de optionele zin, de dagen
("kept" of "bent") en badges. **Nooit minuten, apps, tijden of berichten.** Wie vertrekt, is
meteen weg; wie 30 dagen niets doet en lege Groepen ruimt de nachtelijke opruimtaak op.

Aanzetten (eenmalig, als Detox Together naar buiten gaat):

1. Maak de database aan, in de EU:
   `npx wrangler d1 create screenlimit-detox --jurisdiction eu`
2. Zet wat dat teruggeeft in `wrangler.jsonc`:
   ```jsonc
   "d1_databases": [{ "binding": "DETOX_DB", "database_name": "screenlimit-detox", "database_id": "<id>" }]
   ```
3. Maak de tabellen: `npx wrangler d1 migrations apply screenlimit-detox --remote`
   (de tabellen staan in `migrations/0001_detox.sql`).
4. `REFERRAL_SECRET` staat er al (van de invites); de Groep-id's worden daarmee gemaakt.
5. De opruimtaak draait elke nacht om 03:23 UTC (`triggers` in `wrangler.jsonc`).

## Het gratis 7-dagenplan

`/plan/` (en `/nl/plan/`) is een aanmeldpagina voor een gratis plan van 7 dagen. De aanmelding
komt op dezelfde Brevo-lijst met `SOURCE` = `plan`. Na het bevestigen opent `/plan/start/` met
het hele plan. De teksten staan in `src/i18n/plan.ts`.

Wil je een eigen bevestigingsmail voor het plan (aanrader: "Bevestig en je plan opent"),
maak dan twee extra Double opt-in-templates en zet in Cloudflare:
`BREVO_TEMPLATE_PLAN_EN` en `BREVO_TEMPLATE_PLAN_NL`. Zonder die twee gaat de gewone
wachtlijstmail.

## Mensen die je mailen (feedback, support)

Een adres uit een mail mag je niet zomaar op je lijst zetten. Vraag het in je antwoord, bijvoorbeeld:

> Dank je voor je bericht! […je antwoord…]
>
> PS: wil je af en toe een korte tip en nieuws over ScreenLimit ontvangen? Meld je dan aan via
> https://getscreenlimit.com/nl/?src=mail. Je krijgt eerst een bevestigingsmail.

Zo bevestigt iemand zelf, en staat de toestemming netjes in Brevo.

## Bezoekers tellen (Cloudflare Web Analytics)

In Cloudflare: **Analytics & Logs → Web Analytics → Add a site → getscreenlimit.com** en kies de
automatische installatie (het domein loopt al via Cloudflare). Klaar: Cloudflare voegt het script zelf toe. Er komen geen cookies bij en er is geen banner nodig. (Wil je het liever via
de code: zet een omgevingsvariabele `PUBLIC_CF_ANALYTICS_TOKEN` met het token uit Web Analytics.)

## Vóór de lancering invullen

Deze plekken staan nu tussen [HAKEN]. Op de privacy-, contact- en verwijderpagina zijn ze oranje
gemarkeerd; op de homepage staan ze als gewone tekst:

| Placeholder | Waar | Wat |
|---|---|---|
| ~~`[CONTACT EMAIL]`, `[PRIVACY EMAIL]`~~ | contact, privacy, verwijderen | ingevuld: hello@getscreenlimit.com (`src/config/contact.ts`) |
| `[COMPANY NAME]` | privacy, contact | je bedrijfsnaam (eenmanszaak) |
| `[ADDRESS]` | privacy, contact | vestigingsadres (mag een zakelijk adres zijn) |
| `[KVK NUMBER]` | privacy, contact | KvK-nummer |
| `[VAT NUMBER]` | contact | btw-id |
| `[CHECK DATE]` | homepage, vergelijkingstabel | datum waarop je de vergelijking controleerde |

Zoek ze allemaal met: `grep -rnI "\[[A-Z][A-Z ]*[A-Z]\]" src`

Het contact-e-mailadres moet ook in de app: `src/config/contact.ts` (`CONTACT_EMAIL`). Dan
verschijnt "Feedback sturen" in de instellingen.

## Screenshots vernieuwen

De telefoonbeelden zijn echte schermen van de app (Engels en Nederlands). Verandert de app,
maak dan nieuwe schermafbeeldingen van 780 × 1688 pixels en vervang de bestanden in
`src/assets/screens/en/` en `src/assets/screens/nl/` (zelfde namen). Astro verkleint en
comprimeert ze bij het bouwen.

## Regels voor nieuwe onderdelen

Zie `docs/UI-STACK.md`: eerst KokonutUI, voor grafieken Bklit UI, animatie met Motion,
anders een shadcn-onderdeel, en pas daarna zelf bouwen. Kleuren altijd uit `src/styles/theme.css`
(Aurora, gelijk aan de app).
