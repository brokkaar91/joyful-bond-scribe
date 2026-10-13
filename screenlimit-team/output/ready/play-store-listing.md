# Google Play-listing ScreenLimit (eerste versie)

- **Datum:** 2026-10-12
- **Status:** concept voor brand-guardian (daarna naar Geoff). Niets is geplaatst.
- **Taal:** de listing zelf is Engels, de notities zijn Nederlands.
- **Tekenlimieten:** de limieten hieronder (titel 30, korte beschrijving 80, volledige beschrijving 4000) zijn een richtlijn. Geoff controleert ze in de Play Console, want Google kan ze wijzigen. Ik heb de aantallen met de hand geteld, dus laat de Console de definitieve telling doen.
- **Bronnen:** features en prijzen komen alleen uit CLAUDE.md (bevestigd door Geoff, 2026-10-12). Er staan geen reviews, gebruikersaantallen, lanceerdatum of studentenkorting in.

---

## 1. App-titel (max 30 tekens)

| # | Titel | Tekens |
|---|-------|--------|
| A | ScreenLimit: Scroll Less | 24 |
| B | ScreenLimit: App Blocker | 24 |
| C | ScreenLimit: Pause & Focus | 26 |

Aanbeveling: A. Het is de enige variant die het resultaat noemt (minder scrollen), en "ScreenLimit" blijft vooraan staan voor merkherkenning. "App blocker" (B) is het meest gezochte woord, maar het past minder bij de pauzekant van het product.

## 2. Korte beschrijving (max 80 tekens)

| # | Tekst | Tekens |
|---|-------|--------|
| A | A pause when you need a nudge. A real lock when you need a wall. | 64 |
| B | Pause before you open an app. Lock it with Strict mode when you need more. | 74 |
| C | Scroll less with pauses, a Reels and Shorts filter, and Strict mode. | 68 |

Aanbeveling: A is de kernboodschap uit docs/strategy.md (nog "concept, Geoff keurt goed"). C bevat de meeste zoekwoorden.

## 3. Volledige beschrijving (max 4000 tekens)

Hieronder de tekst om te plakken (ongeveer 2.700 tekens, ruim onder de limiet).

```
Ever opened an app "just for a second" and looked up twenty minutes later?

ScreenLimit helps you scroll less, on your own terms. Sometimes you need a gentle nudge. Sometimes you need a wall. ScreenLimit gives you both.

A PAUSE WHEN YOU NEED A NUDGE
Pick the apps you want to be more mindful of. Before one of them opens, ScreenLimit adds a short pause. A small moment to notice what you are about to do, and to decide if you still want to.

A REAL LOCK WHEN YOU NEED A WALL
Strict mode is a hard lockout. The blocked app really closes and stays closed until the time is up.

We keep it honest: life happens, so there is an emergency button ("Emergency? Open it now"). You can use it 3 times per 7 days, for 10 minutes each time.

WHAT YOU CAN DO
• Pause before an app opens. A moment of awareness before you scroll.
• Strict mode. A hard lockout for the times a pause is not enough.
• Doomscroll limit. Slows down endless scrolling in feeds.
• Blocks. Block chosen apps on a schedule, for a fixed time.
• Focus. Block chosen apps right now, for a fixed time.
• Feed filter. Keeps short-video feeds like Instagram Reels and YouTube Shorts out of your way. Messages, search and profiles stay usable. Want to watch anyway? You can turn Reels on for 10 minutes.

HOW IT WORKS
1. Choose the apps you want to use less.
2. Pick your style: a pause, a limit, a block, or Strict mode.
3. Go about your day. ScreenLimit steps in when you reach for those apps.

WHO IT IS FOR
Anyone aged 13 and up who wants more say over their screen time. Maybe you doomscroll late at night. Maybe you want to keep Reels and Shorts out of your day. Maybe you need to focus for an hour without the usual apps.

ScreenLimit is not against phones or technology. It is against scrolling without noticing. No guilt, no lectures. Just tools that help you choose.

FREE AND PREMIUM
ScreenLimit has a free version and Premium.
• Premium yearly: EUR 39.99 per year, with a 7-day free trial first
• Premium monthly: EUR 6.99 per month
• Around launch there is also a lifetime option for EUR 89.99
Prices include VAT and are charged through Google Play.

QUESTIONS?
Write to hello@screenlimit.com or visit https://getscreenlimit.com

A pause when you need a nudge. A real lock when you need a wall.
```

**Open punten voor Geoff (verwerk in de tekst zodra beantwoord):**
- TODO Geoff: welke functies zijn gratis en welke Premium? De beschrijving zegt alleen "free version and Premium", want CLAUDE.md geeft geen verdeling. Play-gebruikers verwachten dit te zien.
- TODO Geoff: welke permissies vraagt de app (bijv. Accessibility, gebruiksgegevens, overlay)? Google Play eist een eerlijke uitleg in de beschrijving en het formulier. Daarom staat er nu geen permissietekst in.
- TODO Geoff: wat gebeurt er met gebruikersdata (blijft alles op het apparaat)? Zonder bevestiging staat er geen privacyclaim in. Een link naar het privacybeleid is verplicht.
- TODO Geoff: de lifetime-optie geldt "rond de lancering". Wil je die in de listing noemen? Na de lanceringsperiode moet de regel eruit.
- TODO Geoff: verwachte lanceerdatum (staat nog open in CLAUDE.md). Niet in de listing gebruikt.
- TODO Geoff: bevestig dat "Pause before an app opens" (de pauze) een eigen naam in de app heeft. Ik heb alleen een omschrijving gebruikt.
- Bewust weggelaten: de AI-vraag ("Think first") staat in v1 uit en wordt niet beloofd. Het AI-thema hoort op de website en in artikelen, niet in deze listing.

## 4. Screenshotteksten (max 6 woorden per kop)

Screenshots zijn nog niet bekeken. De beschrijvingen zijn wat er te zien moet zijn. TODO Geoff: lever echte schermafbeeldingen aan, dan stem ik de teksten af op de echte UI.

| # | Kop | Aantal woorden | Wat er te zien moet zijn |
|---|-----|----------------|--------------------------|
| 1 | A pause before you scroll | 5 | Het pauzescherm dat verschijnt vóór een gekozen app opent. Rustig, veel witruimte. |
| 2 | Strict mode: a real lock | 5 | Een geblokkeerde app met het Strict mode-scherm en de resterende tijd. |
| 3 | An emergency exit, if needed | 5 | De knop "Emergency? Open it now" in beeld. Toont de eerlijke kant: 3x per 7 dagen, 10 minuten. |
| 4 | Slow down endless scrolling | 4 | Doomscroll limit-instelling of de melding die verschijnt tijdens het scrollen. |
| 5 | Focus now or on schedule | 5 | Het Focus-scherm (nu meteen) naast het Blocks-overzicht (schema). |
| 6 | Keep Reels and Shorts out | 5 | Feed filter-instelling, met zichtbaar dat berichten, zoeken en profielen bruikbaar blijven. |

Opmerking: prijs hoort niet in een screenshot (prijzen en de lifetime-actie kunnen veranderen).

## 5. Zoekwoorden (top 10)

Gebaseerd op wat de concurrenten steeds gebruiken (zie tabel in punt 6). Google Play heeft geen apart zoekwoordenveld: het algoritme leest titel, korte en volledige beschrijving.

| # | Zoekwoord | Waar verwerkt |
|---|-----------|---------------|
| 1 | app blocker | Titel B, volledige beschrijving ("block chosen apps"), Blocks en Focus |
| 2 | screen time | Volledige beschrijving ("your screen time", "FOR WHO"); naam ScreenLimit |
| 3 | doomscrolling / doomscroll | Doomscroll limit, intro en "FOR WHO" |
| 4 | scroll less | Titel A, korte beschrijving C, intro |
| 5 | focus | Titel C, Focus-feature, screenshot 5 |
| 6 | strict mode | Korte beschrijving B en C, volledige beschrijving, screenshot 2 |
| 7 | Reels blocker / block Reels | Feed filter, korte beschrijving C, screenshot 6 |
| 8 | Shorts blocker / YouTube Shorts | Feed filter, korte beschrijving C, screenshot 6 |
| 9 | pause before opening apps | Korte beschrijving A en B, sectie "A pause when you need a nudge" |
| 10 | block apps on a schedule | Blocks-feature, "WHAT YOU CAN DO" |

Bewust niet gebruikt: "digital wellbeing". Dat is de naam van Googles eigen functie. Als zoekterm kan het, maar het suggereert een koppeling met Google. TODO Geoff: wil je dit woord toch proberen, bijvoorbeeld als "alternative to Digital Wellbeing"? Dat moet de brand-guardian beoordelen.

## 6. Concurrentietabel

Onderzoek op 2026-10-12 via zoekresultaten van Google Play-pagina's. Ik heb de pagina's zelf niet volledig geopend (de directe fetch werd geblokkeerd), dus dit zijn samenvattingen van de omschrijvingen. Het is marketingtekst van de ontwikkelaars, niet getoetst. Ik noem bewust geen ratings of downloadaantallen, want die heb ik niet kunnen verifiëren.

| App | Positionering en korte beschrijving | Woorden die ze gebruiken | Bron |
|-----|-------------------------------------|--------------------------|------|
| StayFree | Tracker plus blocker, met focus- en slaapschema's, extensies voor browsers en desktop | screen time, usage, limit, focus, sleep | [Play](https://play.google.com/store/apps/details?id=com.burockgames.timeclocker&hl=en_US) |
| Opal | Focus en schermtijd, met focussessies, app-limieten, schema's en Pomodoro-timer | focus, screen time, limit, timer, schedule | [Play](https://play.google.com/store/apps/details?id=com.withopal.opal&hl=en_US) |
| ScreenZen | Korte pauze vóór afleidende apps, dagelijkse limieten per app | pause, screen time control, limit, block | [Play](https://play.google.com/store/apps/details?id=com.screenzen&hl=en_US) |
| Stay Focused | App- en websiteblokker, Pomodoro, Digital Detox, Strict Mode om de blocklist te vergrendelen | blocker, strict mode, digital detox, focus | [Play](https://play.google.com/store/apps/details?id=com.stayfocused&hl=en_US) |
| one sec | Ademhalingspauze vóór apps, Reels- en Shorts-blokkers, schema's | pause, Reels blocker, Shorts blocker, schedule | [Play](https://play.google.com/store/apps/details?id=wtf.riedel.onesec&hl=en&gl=IT) |
| Shortstop | Gedeelde dagelijkse limiet voor Shorts, Reels en Spotlight, focussessies | block Shorts/Reels, daily limit, focus | [Play](https://play.google.com/store/apps/details?id=com.ladeon.shortstop&hl=en_US) |
| un:short | Frictie in plaats van een harde blokkade: 30 seconden wachttijd en een vraag | Shorts blocker, cooldown | [Play](https://play.google.com/store/apps/details?id=com.muuu.unshort&hl=en) |
| Block (wverlaek) | App- en websiteblokker met strict mode die pauzeren of aanpassen van actieve blokken voorkomt | app and site blocker, strict mode | [Play](https://play.google.com/store/apps/details?id=com.wverlaek.block&hl=en_GB) |

Ook gezien, niet verder uitgewerkt: Freedom, AppBlocker (Pixster Studio, noemt ook Strict Mode), ReelsOff ("Hardcore" mode), App Blocker: Reels & Shorts (met noodontgrendeling).

**Zoekwoorden die steeds terugkomen:** screen time, app blocker, focus, limit, schedule, strict mode, Reels/Shorts blocker, pause, block.

**Waar ScreenLimit zich onderscheidt (hypothese uit een kleine steekproef, geen marktonderzoek):**
- Pauze-apps (ScreenZen, one sec, un:short) bieden meestal alleen zachte frictie. Blokker-apps met strict mode (Stay Focused, Block) zijn vooral planners en blokkers. ScreenLimit zet beide stappen in één app: pauze als je een duwtje nodig hebt, echte lockout als je een muur nodig hebt.
- De noodknop met duidelijke grenzen (3x per 7 dagen, 10 minuten) is een eerlijk verhaal. Dat past bij de toon en vermijdt de claim "onmogelijk te omzeilen".
- Feed filter laat berichten, zoeken en profielen werken. Dit past bij "tegen gedachteloos scrollen, niet tegen apps". Vergelijkbaar met one sec. Check eerst of dit werkelijk een verschil is voordat we het als voordeel noemen.
- Toon: de concurrenten klinken vaak productief of strak. ScreenLimit kan rustig en warm klinken, zonder schuldgevoel.

## 7. Testidee: eerste A/B-test

**Test eerst de korte beschrijving** (Play Console, Store listing experiments). Die is direct zichtbaar in de zoekresultaten en op de pagina.

- **Variant A (controle):** "A pause when you need a nudge. A real lock when you need a wall."
- **Variant C (uitdager):** "Scroll less with pauses, a Reels and Shorts filter, and Strict mode."

Hypothese: A is een merkboodschap, C noemt concrete functies en zoektermen. De test laat zien of bezoekers sneller installeren bij een gevoel (A) of bij een concreet lijstje (C).

Tweede test, daarna: titel A ("Scroll Less") tegen titel B ("App Blocker").

Voorwaarden: een experiment heeft verkeer nodig. Pre-launch is er geen. Pas inplannen na de lancering. TODO Geoff: verwachte lanceerdatum, dan plan ik de tests erop af.

---

## Checklist voor de brand-guardian
- [x] Alleen features uit CLAUDE.md: Strict mode, Doomscroll limit, Blocks, Focus, Feed filter, pauze.
- [x] Noodknop eerlijk genoemd; geen "impossible to bypass" of "unbreakable".
- [x] Prijzen exact uit CLAUDE.md, inclusief btw, via Google Play; geen studentenkorting.
- [x] Geen reviews, gebruikersaantallen, testimonials, medische claims of lanceerdatum.
- [x] AI-vraag niet beloofd.
- [x] Toon rustig en warm, geen schuldgevoel.
- [ ] Open: de TODO Geoff-punten onder punt 3 (gratis versus Premium, permissies, privacy).
