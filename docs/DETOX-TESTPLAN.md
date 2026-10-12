# Detox Together testen met twee telefoons

Detox Together staat in gewone builds uit. Dit plan zet hem aan in een aparte testbuild en
test hem met twee telefoons: **telefoon A** (jij, je start een groep) en **telefoon B** (een
vriend die een dag later via de link meedoet). Reken op 3 tot 9 dagen, omdat dagen pas tellen
als ze voorbij zijn.

## 0. Voorbereiden (eenmalig, ongeveer 20 minuten)

1. **Server aanzetten.** Volg in `website/README.md` het stuk "Detox Together": maak de
   database aan in de EU, zet de koppeling `DETOX_DB` in `wrangler.jsonc` en maak de tabellen.
   `REFERRAL_SECRET` staat er al.
2. **Website live.** De Worker wordt vanaf `main` gebouwd. De Detox-adressen kunnen veilig
   live: zolang de app-schakelaar uit staat, gebruikt niemand ze. Na de merge en de deploy
   moet `https://getscreenlimit.com/d/ABCDEFGH` een pagina tonen en niet de homepage.
3. **Testbuild met de schakelaar aan.**
   - De schakelaar staat al aan op de branch `claude/app-build-k3dje8` (PR #9), en de
     handleiding toont het hoofdstuk Detox Together. Bouw de testbuild van die branch.
   - Let op: merge je PR #9, dan staat Detox Together ook aan voor iedereen die je daarna
     een build geeft. Zet hem vóór een echte release weer uit als hij nog niet klaar is
     (`DETOX_TOGETHER_ENABLED = false` en `"detox"` terug in de `off`-lijst).
   - De build moet een RevenueCat-sleutel hebben, net als voor Premium. Zonder sleutel
     zegt de app "ScreenLimit can't reach its server right now".
   - Bouw met EAS en zet de build op het **interne testkanaal** van Google Play. Voeg telefoon B
     toe als tester. Alleen een installatie via Google Play geeft de groepscode door.

## 1. Dag 0, telefoon A: een groep starten

1. Open ScreenLimit. Op **Vandaag** staat de kaart "Detox Together – Seven days less phone,
   with friends". Controleer dat "Not now" de kaart laat verdwijnen. Je komt dan nog steeds
   bij Detox Together via Instellingen → Together → Detox Together.
2. Tik **Start a detox** (DT1). Controleer:
   - Je doel is je gewone dag min een uur, en met − en + verandert het per 15 minuten.
   - Je kunt een naam voor de groep, je eigen naam en een "waarom" invullen.
   - Leeftijd 15 wordt geweigerd ("16 and over") en 16 werkt.
3. **Your toolkit** (DT2): de drie zwaarste apps en de rustige avond van 22:00 tot 07:00.
   Zet ze aan en controleer in Blocks dat er een avondblok "Bedtime" van 22:00 tot 07:00 bij staat.
4. **Invite your people** (DT3): tik "Share invite" en stuur de link via WhatsApp naar
   telefoon B. Controleer dat de link er zo uitziet: `getscreenlimit.com/d/XXXXXXXX`.
   Probeer ook "Share a picture".
5. Je komt in de groep (DT4): "Starts tomorrow", één persoon, en je doel staat onder "You".

## 2. Dag 1, telefoon B: meedoen via de link (een dag later)

1. Open de link uit WhatsApp in de browser. Controleer:
   - Je ziet "**[jouw naam] invites you to "[groepsnaam]"**".
   - De pagina legt uit hoe het werkt, en wat wel en niet gedeeld wordt.
   - Er staat een knop "Get it on Google Play".
2. Open dezelfde link op een **iPhone**, als je er een hebt. Je ziet dan eerlijk "No iPhone
   version yet" met de wachtlijst, en iPhone staat al aangevinkt.
3. Op telefoon B: tik de Play-knop en installeer vanuit het interne testkanaal.
4. Open de app. Je komt meteen in **"Join [naam]'s group"**, en niet in de gewone
   onboarding:
   - Stap 1: toegang tot schermtijd.
   - Stap 2: naam, leeftijd en waarom.
   - Stap 3: "You're in".
   - Daarna de toolkit.
5. Lukt de Play-route niet (bijvoorbeeld omdat ScreenLimit al op B stond)? Tik dan op de
   webpagina "Already have ScreenLimit? Open the group in the app".

## 3. Dag 1 en verder: elke dag even kijken (beide telefoons)

- **Groepsscherm** (via de kaart op Vandaag):
  - A staat op "Day 1 of 7" en B op "Starts tomorrow".
  - Vanaf dag 2 staan er stippen: groen is volgehouden, oranje is gebogen.
  - Punten, 🔥 reeks en badges kloppen met wat jullie deden.
  - Nergens staan minuten of apps van de ander.
- **Zwaaien:** tik "Wave" bij de ander. De ander ziet "[naam] waved at you today", en je kunt
  maar één keer per dag zwaaien.
- **Weddenschap:** tik "Change" en vul "buys the coffee" in. Probeer ook "pays €5": dat moet
  geweigerd worden, want het gaat nooit om geld.
- **Doel aanpassen:** met − en + onder "You". Je doel blijft op je eigen telefoon.
- **Pauze:** open een gepauzeerde app. Onder de pauze staat "🤝 [naam] is keeping it up
  today" als die ander gisteren zijn doel haalde.
- **Ochtendbericht:** de eerste keer dat je 's ochtends tussen 06:00 en 12:00 je telefoon
  gebruikt, krijg je "Yesterday in [groepsnaam]". Je krijgt het maar één keer per dag en nooit
  's avonds. Zet het uit via Instellingen → Morning note en controleer dat het de volgende
  ochtend wegblijft.
- **Groepsdag:** laat jullie allebei een dag onder je doel blijven. De dag erna staat er
  "1 group day in a row" en hebben jullie allebei een bonuspunt.

## 4. Maandag: de weekfinale

- Op maandag staat in de groep "Last week's finale is in". Daar zie je:
  - de winnaar met 👑
  - de top 3
  - het aantal groepsdagen
  - de nieuwe badges
  - voor wie de weddenschap is
- Probeer "Share the finale".
- Daarna staat iedereen weer op nul ("A new week: everyone at zero"), en de kroon blijft
  zichtbaar.

## 5. Na dag 7 (DT5)

- In de groep staat "Your 7 days are done". Je ziet het aantal volgehouden dagen, maar geen
  minuten.
- **Keep going at this level:** controleer in Instellingen → App timers dat de timers zijn
  ingesteld, en nooit hoger dan wat er al stond.
- **Start a new round:** je staat weer op "Day 1 of 7" en de groep blijft bestaan.

## 6. Stil vertrekken

- Op telefoon B: Groep → onderaan **Leave quietly** → bevestigen. B komt terug op Vandaag.
- Op telefoon A verdwijnt B na een verversing uit de lijst, zonder bericht.
- Open de oude link opnieuw. Telefoon A staat er nog in, dus de groep bestaat nog.
  Vertrekt A ook, dan zegt de link "This invite has expired".

## Wat je mij terugstuurt

Per stap: werkt / werkt niet. Stuur bij iets vreemds een screenshot en zeg welke telefoon het
was (merk en Android-versie).
