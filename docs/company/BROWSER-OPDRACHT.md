# Browseropdracht, 29 december 2026

Je helpt mij (Geoff) in Google Play Console (app ScreenLimit, com.getscreenlimit.app), Google Ads (alleen de Zoekwoordplanner), Google Search Console (getscreenlimit.com), Instagram en TikTok. Ik ben al ingelogd. Werk in het Nederlands, stap voor stap. Deel 1 is Play Console (punt 1 t/m 7), deel 2 Google (8 t/m 10), deel 3 (11) kan alleen in mijn eigen Chrome, punt 12 is weer Play Console. Begin met punt 1, 12 en 11 (die hebben haast), daarna de rest.

VASTE REGELS
- Kijk eerst wat al is ingevuld (deze opdracht vervangt die van 28 december; een deel kan al gedaan zijn); doe alleen wat ontbreekt of anders is.
- Neem teksten en ID's precies over.
- Stop en vraag mij eerst bij: betalen, iets accepteren of ondertekenen, mijn identiteit, iets verwijderen, iets ter beoordeling indienen of publiceren, en elke keuze die hier niet staat.
- Upload nu GEEN nieuwe app-versie en vervang de winkelteksten en screenshots niet.
- Verstuur geen enkele e-mail of bericht.

1. TESTERS (alleen kijken)
Testen en releasen > Testen > Gesloten testen > Track beheren > tabblad Testers. Vertel mij: hoeveel testers zijn aangemeld, welke versiecode live staat, en de opt-in-link ("Link kopiëren"). Noem geen e-mailadressen.

2. PROEFPERIODE VAN 30 DAGEN
Inkomsten genereren > Producten > Abonnementen. Bij screenlimit_premium en screenlimit_student, basisplan yearly: maak de aanbieding trial-30d (alleen nieuwe klanten, gratis proefperiode 30 dagen), activeer die, en deactiveer daarna trial-7d. Bestaan de abonnementen niet, meld dat en sla deze stap over.

3. CONTACTADRES
Winkelaanwezigheid > Store-instellingen > Contactgegevens: het contactadres dat op getscreenlimit.com/contact staat.

4. APP-CONTENT > App-toegang (Inloggegevens)
Vervang de uitleg voor de beoordelaar door:
No login needed. After a short setup: pick one app (for example Instagram), allow the Accessibility Service when asked (the app explains it first), continue with the free version, then open that app: the ScreenLimit pause appears. Free works for one app, with its pause, limits, blocks and Focus; the Today tab shows which one. More apps, Strict mode, Site block and the full week need a subscription; the first month of the yearly plan is free.

5. APP-CONTENT > Veiligheid van gegevens > E-mailadres
Doelen aan: "App-functionaliteit" en "Fraudepreventie, beveiliging en naleving". Doelen uit: "Berichten van de ontwikkelaar" en "Advertenties of marketing".
Zie je dat de app accounts aanbiedt of dat er meer is ingevuld dan alleen dit, meld dat en verander verder niets.

6. VERKLARING FOREGROUND SERVICE (Special use)
Detects which app is in the foreground so the pause the user set up can be shown. It is a fallback: it starts when the Accessibility Service is switched off or unavailable (for example in Android's Advanced Protection mode) and usage access is granted, and stays idle if that service comes back. It shows a persistent notification while running. The user can stop it at any time by stopping the app in Android.

7. VERKLARING TOEGANKELIJKHEID (Accessibility API)
"Is your app an accessibility tool?": No. Beschrijving:
ScreenLimit helps people use their phone more consciously by showing a short pause before apps they chose themselves (for example Instagram or TikTok), and blocks during hours they set themselves. The Accessibility Service is used for one core purpose: to notice which app has just come to the foreground (TYPE_WINDOW_STATE_CHANGED, package name only), so the pause or block screen can appear at that moment. For the Scroll limit (on by default, can be switched off) it processes scroll events (TYPE_VIEW_SCROLLED) for the user-selected apps only and discards all others, to count scroll distance in pixels — no content — and it can draw a non-interactive dimming overlay (TYPE_ACCESSIBILITY_OVERLAY, never taking touches) that is removed as soon as the user leaves the app. Only when the user switches on Site block (the user's own list and the optional gambling and adult site categories) does it look further: it then reads only the address bar of listed browsers, never the page. The service never reads messages or text input, never performs actions or gestures on behalf of the user, and sends no data off the device. Before the service is enabled, the app shows a prominent disclosure explaining exactly this and asks for explicit consent. Users can switch the service off at any time; the app then falls back to usage access, with slower detection.
Vraag mij om de YouTube-link van de demonstratievideo.

Bij 6 en 7: opslaan als concept mag, indienen pas na mijn ja.

8. ENGELSE ZOEKVOLUMES (alleen kijken)
ads.google.com > Gereedschap > Planning > Zoekwoordplanner > "Zoekvolume en prognoses ontvangen". Locaties: Verenigde Staten en Verenigd Koninkrijk. Taal: Engels. Plak deze lijst:
screen time limit, screen limit, app timer, app timer android, app limit, app blocker, app blocker android, best app blocker android, block apps, doomscrolling, doomscrolling meaning, how to stop doomscrolling, screen time calculator, screen time app, reduce screen time, digital detox app, focus app, instagram time limit, tiktok screen time limit
Noteer per woord het gemiddelde aantal zoekopdrachten per maand. Zet de uitkomst in de repo brokkaar91/joyful-bond-scribe als docs/seo/zoekvolumes-2026-12-en.csv met de kolommen "zoekwoord,gem. zoekopdrachten per maand,bron" (bron: Google Ads Keyword Planner, US+UK, met de periode die het scherm toont) en push naar main. Maak NOOIT een campagne, verander niets aan het account of de betaling, geef niets uit.

9. INDEXERING AANVRAGEN
search.google.com/search-console > property getscreenlimit.com > bovenin "URL-inspectie". Doe dit voor:
https://getscreenlimit.com/blog/tiktok-screen-time-limit/
https://getscreenlimit.com/nl/blog/tiktok-screen-time-limit/
https://getscreenlimit.com/blog/healthy-screen-time-adults/
https://getscreenlimit.com/nl/blog/healthy-screen-time-adults/
https://getscreenlimit.com/blog/revenge-bedtime-procrastination/
https://getscreenlimit.com/nl/blog/revenge-bedtime-procrastination/
https://getscreenlimit.com/blog/digital-detox-weekend/
https://getscreenlimit.com/nl/blog/digital-detox-weekend/
Staat er dat de URL nog niet in Google staat, klik "Indexering aanvragen". Verander verder niets.

10. SEARCH CONSOLE-CIJFERS (alleen kijken)
search.google.com/search-console > getscreenlimit.com. Noteer: Prestaties, laatste 28 dagen (klikken, vertoningen, CTR, gemiddelde positie, top 25 zoekopdrachten en top 25 pagina's); Indexering > Pagina's (aantallen en redenen; klik op "Uitgesloten door tag noindex" en noteer alle URL's: verwacht zijn alleen adressen met /key, /404 of /waitlist/, meld elk ander adres aan mij); Beveiliging en handmatige acties > Handmatige acties. Zet de uitkomst als nieuw blok met datum bovenaan de metingen in docs/company/SEARCH-CONSOLE.md (zelfde opbouw als het blok eronder) en push naar main. De repo is openbaar: zoekopdrachten met een persoonsnaam of e-mailadres laat je weg.

11. FEITFOUT IN ONZE POSTS VAN 26 DECEMBER (vraag mij eerst)
Het onderzoek had 143 deelnemers in twee groepen; niet alle 143 kregen de limiet. Laat mij per post de oude en nieuwe tekst zien en pas pas aan na mijn ja. Alleen de eerste zin(nen) veranderen, hashtags en de rest blijven staan. Is er geen knop om te bewerken, sla de post over en meld het. Niets verwijderen of opnieuw plaatsen.
a. TikTok @getscreenlimit, fotopost van 26 dec, begint met "143 students gave Instagram". Nieuw begin: "Students who kept Instagram, Snapchat and Facebook to 10 minutes a day each felt less lonely after three weeks than those who scrolled as usual (UPenn, 2018, 143 students in two groups)."
b. TikTok, video van 26 dec, begint met "10 minutes per app, per day. 143 students did it". Nieuw begin: "10 minutes per app, per day. In a 3-week study, the students who tried it felt less lonely than those who didn't. Which app would you limit first?"
c. Instagram @screenlimit_appblocker, Reel van 26 dec, begint met "Screen time limit idea". Nieuw begin: "Screen time limit idea: 10 minutes per app, per day. Researchers tested it for 3 weeks."

12. ACCOUNTEISEN VOOR 2027 (alleen kijken, niets invullen of indienen)
Play Console. Kijk op het startscherm (meldingen/taken), in Ontwikkelaarsaccount (Accountgegevens en, als het er staat, verificatie van ontwikkelaar/pakketnaam) en bij Beleidsstatus. Vertel mij: staat er iets open over verificatie, "handelaar" (trader status) of de pakketnaam com.getscreenlimit.app, met welke datum? Is het account persoonlijk of zakelijk? Noem geen adressen of nummers, en zet hiervan niets in de repo.

KLAAR? Geef een lijstje: wat gelukt is, wat al goed stond, wat niet lukte.
