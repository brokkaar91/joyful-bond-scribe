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
| Wachtlijst-server (Cloudflare Function) | `functions/api/waitlist.js` |
| Beveiligingsheaders | `public/_headers` |
| Deelafbeeldingen (social) | `public/og-en.png`, `public/og-nl.png` |

## Lokaal bekijken

```bash
cd website
npm install
npm run dev        # http://localhost:4321  (de wachtlijst werkt hier niet: die draait op Cloudflare)
npm run build      # maakt dist/
npm test           # test de wachtlijstfunctie
npm run check      # typecontrole
```

## Live zetten op Cloudflare Pages (eenmalig, ±15 minuten)

1. Maak een gratis account op [dash.cloudflare.com](https://dash.cloudflare.com).
2. **Workers & Pages → Create → Pages → Connect to Git** en kies de GitHub-repo
   `joyful-bond-scribe`.
3. Instellingen van de build:
   - **Production branch:** de branch waar de site op staat (nu `claude/app-build-k3dje8`,
     later `main`)
   - **Framework preset:** Astro
   - **Root directory:** `website`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Klik **Save and Deploy**. Na een paar minuten staat de site op een `*.pages.dev`-adres.
5. **Custom domains → Set up a domain →** `getscreenlimit.com` (en ook `www.getscreenlimit.com`).
   Staat het domein bij een andere registrar, dan laat Cloudflare zien welke DNS-regels je
   daar moet zetten. Het makkelijkst is het domein zelf naar Cloudflare te verhuizen.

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
6. Terug in Cloudflare: **het Pages-project → Settings → Variables and Secrets → Add**, voor
   **Production**:
   - `BREVO_API_KEY` = de sleutel (kies **Encrypt / Secret**)
   - `BREVO_LIST_ID` = het lijst-id
   - `BREVO_TEMPLATE_EN` = het Engelse template-id
   - `BREVO_TEMPLATE_NL` = het Nederlandse template-id
7. **Deployments → Retry deployment** zodat de nieuwe instellingen meedoen.
8. Test: vul je eigen adres in, klik de link in de mail, en je komt uit op
   `/waitlist/confirmed`. In Brevo staat je adres dan in de lijst.

Brevo moet ook weten dat je mag mailen vanaf je domein: **Senders, Domains & Dedicated IPs →
Domains → Add a domain** en zet de DNS-regels die Brevo toont (in Cloudflare → DNS). Dat kan pas
als je e-mailadres er is.

## Bezoekers tellen (Cloudflare Web Analytics)

In Cloudflare: **het Pages-project → Metrics → Web Analytics → Enable**. Klaar: Cloudflare voegt
het script zelf toe. Er komen geen cookies bij en er is geen banner nodig. (Wil je het liever via
de code: zet een omgevingsvariabele `PUBLIC_CF_ANALYTICS_TOKEN` met het token uit Web Analytics.)

## Vóór de lancering invullen

Deze plekken staan nu tussen [HAKEN]. Op de privacy-, contact- en verwijderpagina zijn ze oranje
gemarkeerd; op de homepage staan ze als gewone tekst:

| Placeholder | Waar | Wat |
|---|---|---|
| `[CONTACT EMAIL]` | contactpagina | algemeen adres, bijv. hallo@getscreenlimit.com |
| `[PRIVACY EMAIL]` | privacy, contact, verwijderen | bijv. privacy@getscreenlimit.com |
| `[COMPANY NAME]` | privacy, contact | je bedrijfsnaam (eenmanszaak) |
| `[ADDRESS]` | privacy, contact | vestigingsadres (mag een zakelijk adres zijn) |
| `[KVK NUMBER]` | privacy, contact | KvK-nummer |
| `[VAT NUMBER]` | contact | btw-id |
| `[LIFETIME OFFER ENDS]` | homepage, prijzen | einddatum van het early-bird-aanbod |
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
