# Concept: privacytekst en voorwaarden kloppend maken (2026-12-25, website doorgevoerd na Geoffs ja)

Rol Privacy en juridisch, vergeleken met de code. De teksten voor de website staan live, behalve de verwijderbelofte voor de studentencheck (deel 5).
Bestanden: `website/src/components/site/PrivacyPage.astro`, `TermsPage.astro`, `DeletePage.astro`. Duits en Frans tonen Engels.

## 1. Lege plekken (ook live op /privacy)
`[COMPANY NAME]`, `[ADDRESS]`, `[KVK NUMBER]`, op de contactpagina ook `[VAT NUMBER]`. Geoff levert ze aan.

## 2. Adresbalk
De tekst zegt dat alleen Site block het adres in de browser leest. Ook het gratis blok op gok- en pornosites doet dat
(`src/services/foregroundWatcher.ts`, beide blokken staan standaard uit).

- EN: "Two optional features look slightly further, and only while you have them switched on: Site block (your own list)
  and the gambling and adult site blocks. Both read only the address in your browser's address bar, in the listed
  browsers. Not the page, not your tabs."
- NL: "Twee optionele functies kijken iets verder, en alleen zolang jij ze aan hebt staan: Site block (je eigen lijst) en
  het blokkeren van gok- en pornosites. Beide lezen alleen het adres in de adresbalk van je browser, in de genoemde
  browsers. Niet de pagina, niet je tabbladen."
- De slotzin "With it off…" moet mee. Eerst nakijken wat er nog meer gelezen wordt (scrollafstand).

## 3. Toestemmingen die ontbreken
Gebruikstoegang, de lijst met geïnstalleerde apps en "weergeven over andere apps" staan er niet in. De zin dat Android
een geopende app "only" via de toegankelijkheidsservice kan zien, klopt niet (gebruikstoegang is de reserve).

- EN: "Usage access reads the screen time Android already keeps per app, including from before you installed
  ScreenLimit, and is the backup way to notice which app is in front. ScreenLimit reads the list of apps on your home
  screen so you can choose some. Show on top of other apps lets the pause appear when the accessibility service is off.
  All of this stays on your phone."
- NL: "Met gebruikstoegang leest ScreenLimit de schermtijd die Android al per app bijhoudt, ook van vóór de installatie;
  het is ook de reserve om te zien welke app open is. ScreenLimit leest de lijst met apps op je telefoon, zodat jij kunt
  kiezen. Weergeven over andere apps laat de pauze verschijnen als de toegankelijkheidsservice uit staat. Dit blijft
  allemaal op je telefoon."

## 4. Functies die niet meer bestaan
- Weg: "What you tapped when a pause asked what you needed" (en de Nederlandse zin).
- "Which awareness facts you have seen, and what the on-device lab learned" wordt "Which awareness facts you have seen" /
  "Welke feitjes je zag".
- App: `src/app/settings/about.tsx` noemt ook nog "what you answered during a pause".

## 5. Gegevens op servers niet genoemd (verwijderpagina)
De vingerafdruk van de studentencheck (zonder einddatum), en het anonieme RevenueCat-id met uitnodigingen.
- EN: "RevenueCat keeps an anonymous id with your purchases and invite counts, and we keep a scrambled fingerprint of a
  school address used for the student price. To have these deleted, email us. We do it within 30 days."
- NL: "RevenueCat bewaart een anoniem id met je aankopen en het aantal uitnodigingen, en wij bewaren een onherkenbare
  vingerafdruk van een schooladres voor de studentenprijs. Wil je dat laten verwijderen, mail ons. We doen het binnen 30 dagen."
- Vooraf: zorgen dat we een vingerafdruk ook echt kunnen verwijderen.

## 6. Voorwaarden
- "Every pause can be walked through" klopt niet voor gok- en pornoblokken. EN: "Every pause can be walked through.
  Blocks you set yourself are different: Strict mode opens after a wait, and if you lock the gambling or adult site
  block, switching it off takes 24 hours, or a friend's key if you gave one." NL: "Door elke pauze kun je heen. Blokken
  die je zelf instelt zijn anders: Strict mode gaat open na even wachten, en zet je het blok op gok- of pornosites op
  slot, dan duurt uitzetten 24 uur, of gebruik je de sleutel van een vriend als je die hebt gegeven."
- "use your phone and AI more consciously": "and AI" weg (Think first staat uit).

## 7. Voor het indienen (`docs/PLAY-RELEASE.md`)
- Hoofdstuk 4, gegevensveiligheid: de regels over "Advertenties of marketing" spreken elkaar tegen. Hangt af van of de
  account-sleutels in de build zitten. Eerst uitzoeken.
- Foreground service-verklaring: de dienst start ook zonder gekozen apps en heeft geen stopknop. Tekst aanpassen:
  "It starts when the Accessibility Service is off or unavailable and usage access is granted, and shows a notification
  while running." De manier om hem te stoppen eerst op een telefoon testen.
