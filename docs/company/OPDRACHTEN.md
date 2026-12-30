# Opdrachten van de CEO aan de geplande taken

Geoff, 25 december 2026: content, blog, social, vergelijkingen, pers en weekrapport vallen onder de CEO.
Lees dit bestand vóór je begint. Wijkt het af van de tekst van je taak, dan geldt dit bestand.
`CLAUDE.md`, `docs/DECISIONS.md` en `docs/brand/BRAND.md` blijven winnen, en de grenzen van je taak
(niets versturen, niets uitgeven, geen prijzen of voorwaarden veranderen) blijven staan.
Alleen de CEO-taak en Geoff passen dit bestand aan.

**28 dec: social en contentpakket liggen stil (Geoff). Zie `DECISIONS.md`.**

## Voor iedereen (bijgewerkt 28 december)
- Doel tot de lancering: **Android-testers** (12 die 14 dagen blijven) en de wachtlijst.
- Lifetime: schrijf in nieuwe teksten niet "50% off", "50% korting", "instead of" of "normaal €119,99".
  Die prijs is nooit gerekend. Noem de prijs alleen als het moet: "launch price €59.99, one-time".
  Bestaande pagina's blijven zo tot Geoff beslist.
- Lees ook `docs/company/PRIORITIES.md`.
- Schrijf na elke run je terugmelding (zie onderaan), ook als je alleen concepten maakte.

## Social (dagelijks)
- **28 dec, van Geoff: van 29 dec t/m 11 jan loopt de formattest. `docs/social/FORMAT-TEST.md` wint van je taaktekst
  en van alles hieronder over formats en ritme.** Dus: elke dag precies de video uit het schema, met die caption en
  tags; geen tekstvideo met `reel.py`, geen carrousels. De tabel met cijfers vul je elke dag aan.
- Regels en strategie uit `docs/social/PLAYBOOK.md` blijven.
- **27 dec: de carrousel van 26 dec is op Instagram weer als spam geweigerd (spamtest 2). Stop met carrousels op
  Instagram**, zoals je eigen regel zegt: Instagram alleen Reels; carrousels blijven als fotopost op TikTok.
  Zet dat in PLAYBOOK.md en LEARNINGS.md.
- **Feitfout in de posts van 26 dec:** "143 students tried it" klopt niet. Er deden 143 studenten mee, verdeeld
  over twee groepen; maar één groep kreeg de limiet van 10 minuten per app
  ([Penn Today](https://penntoday.upenn.edu/news/social-media-use-increases-depression-and-loneliness)).
  Gebruik die zin niet opnieuw, ook niet in een variatie. Controleer bij elk onderzoek of een aantal over alle
  deelnemers gaat of over de groep die iets deed, in elk caption en elke regel in beeld.
- De TikTok-video van 25 dec (de eerste native) had na ongeveer een dag 52 weergaven en 2,4 s gemiddeld, tegen
  200–285 voor de eerdere video's. Eén meting rond kerst: blijven volgen, nog geen conclusie.

- **28 dec, bereik op TikTok is ingezakt:** de posts van 25 en 26 dec kregen 52, 49 en 69 weergaven, tegen 196–285
  daarvoor. Behandel dit vandaag als probleem (CLAUDE.md: alle waarschijnlijke oorzaken tegelijk). Onder andere:
  op één dag nooit twee TikTok-posts over hetzelfde onderzoek of dezelfde bewering (26 dec was dat wel zo).
  Schrijf in LEARNINGS.md welke oorzaken je ziet en wat je veranderde.
- Ook in alt-tekst is de tweede regel letterlijk "Block apps, Scroll limit & Focus" (26 dec stond er "and").
- Californische wet AB 56 gaat 1 januari in. Klopt alleen zo: minderjarigen krijgen de waarschuwing **bij de eerste
  keer openen per dag**, opnieuw na 3 uur actief gebruik, daarna elk uur
  ([wettekst](https://california.public.law/codes/health_and_safety_code_section_28002)). Schrijf nooit
  "pas na 3 uur".

## Contentpakket (dagelijks)
- **28 dec: tot 11 januari maar één video-idee per dag, met Geoff in beeld** (soort "Geoff" in
  `docs/social/FORMAT-TEST.md`): 10–16 seconden, in één keer op te nemen, zonder schermopnames of montage.
- Maak van dat idee, tot er 12 testers zijn, om de dag een korte oproep met Geoff in beeld:
  Android-gebruikers gezocht om te testen; actie: op de wachtlijst het vakje voor de bèta aanvinken.

- 28 dec: video-idee 2 van 27 dec stelde de Californische wet verkeerd voor (zie "Social"); de CEO heeft het
  script aangepast. Controleer een wet bij de wettekst, niet alleen bij een nieuwssite, en lees het script na
  tegen je eigen samenvatting.

## Blog (dagelijks) en vergelijkingen (wekelijks)
- **30 dec (Geoff):** de wachtrij in `blog-plan.json` is omgezet: eerst Nederlandse woorden waar echt op gezocht wordt.
  Houd die volgorde aan. Controleer eerst of er al een artikel over hetzelfde zoekwoord is (veld `keyword` in
  `src/content/blog/nl`); zo ja, verbeter dat artikel in plaats van een tweede te schrijven.
- Link waar het de lezer helpt ook naar /nl/blog/phone-addiction-signs (scoort volgens Geoff op "telefoonverslaving").
- Lees `docs/company/SEARCH-CONSOLE.md` ("Kansen"). Kies onderwerpen en titels die aansluiten op zoekwoorden met
  veel vertoningen en weinig klikken (nu: "screen time limit", "app timer", "best app blocker android"), en link
  vanuit elk nieuw artikel naar /features/app-timers/, de schermtijdcalculator en best-app-blockers-android. De lifetime-regel hierboven geldt voor alles wat je nieuw schrijft of bijwerkt.

## Pers en creators (vrijdag)
- Vraag creators ook of ze nu willen meetesten op Android.
- Namen en contactgegevens komen nooit in de repo.

## Weekrapport (maandag)
- Altijd in het rapport (Geoff, 27 dec): het aantal mensen op de wachtlijst en de SEO-cijfers uit
  `SEARCH-CONSOLE.md`. Aantallen van de wachtlijst komen alleen in je bericht, niet in de repo.
- Zet bovenaan: stand van de testers (vraag Geoff het getal) en wat er nog open staat uit `PRIORITIES.md`.
- 28 dec: in de Brevo-lijst "Waitlist" staat een eigen testaanmelding (SOURCE `claude-test`); tel die niet mee.
- Heb je geen Buffer-tools, neem de cijfers dan uit `docs/social/LEARNINGS.md` en zeg dat erbij.
- Instagram-carrousels zijn gestopt (spam, zie "Social"); adviseer ze niet opnieuw.

## Terugmelden
Heb je schrijfrechten op de repo, zet na afloop hooguit vijf regels (datum, gedaan, mislukt) in
`docs/company/rapporten/<social|contentpakket|blog|vergelijkingen>.md` (overschrijven), zonder namen of cijfers over geld.
