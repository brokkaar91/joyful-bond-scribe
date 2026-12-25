# Takenlijst ScreenLimit

Wat er nog moet gebeuren tot de lancering, in een logische volgorde. Vink af met `[x]`.
Laatst bijgewerkt: 25 december 2026.

## 1. Mail en website
- [x] `hello@getscreenlimit.com` ontvangen (Cloudflare Email Routing) en versturen (Gmail + Brevo)
- [ ] In Play Console het contact-e-mailadres vervangen door `hello@getscreenlimit.com`
- [ ] Zakelijke mailbox: Google Workspace Business Starter voor `hello@getscreenlimit.com` (advies 2026-12-19), stappen in `docs/MAILBOX-SETUP.md`; na de goedkeuring door Google. Brevo blijft de wachtlijst- en codemails sturen
- [x] Wachtlijst op de website koppelen aan Brevo (stappen in `website/README.md`, "De wachtlijst koppelen aan Brevo"):
  - [x] Brevo: lijst `Waitlist` (id 3), door Claude gemaakt
  - [x] Brevo: contactvelden `PLATFORM`, `LANGUAGE`, `BETA`, `SOURCE`, en voor uitnodigingen `REFERRED_BY`, `REF_LINK`, `REFERRALS`, `REF_CREDITED`
  - [x] Brevo: Double opt-in-mails in EN, NL, DE en FR (id 1–4), afzender `hello@getscreenlimit.com`
  - [x] Brevo: API key maken (begint met `xkeysib-`)
  - [x] Cloudflare: `BREVO_API_KEY` (Secret)
  - [x] `BREVO_LIST_ID` en `BREVO_TEMPLATE_*` staan in `website/wrangler.jsonc`
  - [ ] Cloudflare: de oude kopie van `BREVO_API_KEY` bij Settings → Build → Variables verwijderen (daar staat hij als leesbare tekst; de website gebruikt de geheime versie)
  - [x] Duitse en Franse bevestigingsmails
  - [x] Testen met je eigen adres: bevestigingsmail komt binnen, adres staat in de lijst (2026-12-15)
  - [x] Cloudflare: `STUDENT_SECRET` en `REFERRAL_SECRET` (door Claude gezet, 2026-12-15)
  - [ ] Studentencheck in de app testen met een school-mailadres
  - [x] Cloudflare: D1-database `screenlimit-students` (EU), gekoppeld als `STUDENT_DB`
- [ ] Bedrijfsgegevens doorgeven aan Claude, zodat de lege plekken op de website (contact- en privacypagina) gevuld worden: bedrijfsnaam, adres, KVK-nummer, btw-nummer. Google kan een privacybeleid met lege plekken afkeuren.

## 1b. Duits en Frans afmaken
- [ ] Play Console: Duits (de-DE) en Frans (fr-FR) toevoegen bij Manage translations, met teksten en beelden uit `docs/store/LISTING.md`
- [ ] Privacybeleid en voorwaarden in het Duits en Frans (nu Engels; voor gebruikers in Duitsland en Frankrijk is een eigen taal netter)
- [ ] Een moedertaalspreker de Duitse en Franse app één keer laten doorlopen

## 1c. De nieuwste versie testen
- [ ] Eerst de proefperiode op 30 dagen zetten (zie hoofdstuk 5), dan versiecode 18 uploaden in Play Console (gesloten test). Bestand: https://expo.dev/artifacts/eas/lrjMvp0dPFFAAFAkBmXC2fiWOz9IhF1RgAF0hKvlfPI.aab · tekst: `docs/PLAY-RELEASE.md`, "Release-opmerkingen". Versiecode 7 tot en met 17 kun je overslaan. Er is een kant-en-klare opdracht voor Claude in Chrome (`opdracht-play-console.txt`, verstuurd op 24 december).
- [ ] Winkelvermelding vervangen in Play Console: de volledige beschrijving (`docs/store/LISTING.md`), de 8 screenshots per taal (`docs/store/screenshots/`) en de functieafbeelding (`docs/store/feature-graphic-*.jpg`). De beelden tonen nu de echte app.
- [ ] Eerst zelf testen met de Premium-testversie (APK, 25 december 2026, vierde van die dag: vier vaste pauzeschermen, de noodknop, geen meters en geen vraag hoe je je voelt, nieuwe widget, “Vandaag niet meer”, twee toestemmingen): https://expo.dev/artifacts/eas/oSiVuD934_4KEw_GAVGQt9yk7fz3f9yaOWYK7R1w5TM.apk · installeren: `TESTING.md`, "Of: de testversie met Premium". Loop daarna hoofdstuk 1 tot en met 5 en hoofdstuk 8 na. **Vooral 1.9:** komt de pauze ook met “Weergeven over andere apps” uit? En 1.10 tot en met 1.13: houdt elke soort pauze zijn vaste kleur, komen er nooit twee vlak na elkaar, en werkt de noodknop één keer per dag?
- [ ] Volgende winkelversie, versiecode 19 (doet Claude, als Geoff klaar is met testen): de vier vaste pauzeschermen, de noodknop, de nieuwe widget, “Vandaag niet meer”, de kortere start en de meldingen op een later moment zitten nog niet in versiecode 18. De release-opmerkingen staan klaar in `docs/PLAY-RELEASE.md`, en de nieuwe winkelbeelden in `docs/store/`
- [ ] Versiecode 18 op je telefoon zetten via de testlink en `TESTING.md` nalopen (een half uur): pauze, limieten, blokken, wat er gebeurt als Android ScreenLimit uitzet, hoofdstuk 6 (de gratis maand starten) en vooral hoofdstuk 7 (de gratis versie met één app)
- [ ] De widget “Tijd over & Focus” op je beginscherm zetten en testen (`TESTING.md`, 8.4 tot en met 8.10)
- [ ] Gratis account: de widget laat alleen je gratis app zien, en op 60 tikken start Focus voor die ene app
- [ ] Tweede widget, “Totale schermtijd”: klopt het getal met Android's Digitaal welzijn? (`TESTING.md`, 5.1)

## 2. Google Play: testen
- [ ] Opzoeken of het ontwikkelaarsaccount persoonlijk of zakelijk is (Instellingen → Ontwikkelaarsaccount → Accountgegevens)
- [ ] Interne test live zetten en de app zelf via de testlink installeren
- [ ] Bij een persoonlijk account: gesloten test met minstens 12 testers, 14 dagen achter elkaar (uitnodiging in `docs/PLAY-RELEASE.md`, hoofdstuk 6)
- [ ] **Firebase Test Lab: automatisch testen op echte toestellen, mét toegankelijkheid en gebruiksgegevens aan.**
  Het kan: een testprogramma (instrumentatietest) mag op het testtoestel zelf de toegankelijkheidsdienst en
  gebruiksgegevens aanzetten, wat een gewone robot niet kan. Daarna opent het een kleine nep-scroll-app die we
  zelf meeleveren (Instagram staat niet op die toestellen) en kijkt of de pauze verschijnt, de doomscroll-pauze
  komt en een blok werkt. Gratis: ongeveer 5 echte toestellen per dag.
  - Geoff: Firebase-project aanmaken (console.firebase.google.com → Project toevoegen, naam `screenlimit`, Analytics
    **uit**), Test Lab aanzetten, en een serviceaccount-sleutel als GitHub-secret `FIREBASE_TEST_LAB_KEY` zetten
    (nooit in de chat). Claude geeft de klikstappen als het zover is.
  - Claude: het testprogramma, de nep-scroll-app en een GitHub-taak die bij elke versie bouwt en op 3–5 toestellen
    test (Samsung, Pixel, Xiaomi; Android 10 tot 16), met video's en crashlogs.
- [ ] Na het uploaden naar een testtrack: Play Console → Testen → **Pre-launch-rapport** bekijken (Google test de app automatisch op echte toestellen: crashes, screenshots, toegankelijkheid). Stuur Claude de crashes of screenshots.

## 3. Betalingen (RevenueCat), stappen in `docs/PREMIUM-SETUP.md`
- [ ] Play Console: abonnementen `screenlimit_premium` (`yearly`, `monthly`) en `screenlimit_student` (`yearly`), eenmalig product `screenlimit_lifetime`
- [ ] RevenueCat: account, project, Google Play koppelen via service account
- [ ] RevenueCat: entitlement `premium`, offerings `default` en `student`
- [x] Publieke sleutel (`goog_…`) in `eas.json` gezet (2026-12-18)
- [x] Nieuwe build maken, zodat de sleutel in de app zit (versiecode 6, 2026-12-19)
- [x] Cloudflare: `REFERRAL_SECRET` (door Claude gezet, 2026-12-15)
- [ ] Cloudflare: `REVENUECAT_SECRET` (sleutel `sk_…`, nooit in de chat)
- [ ] RevenueCat: product `screenlimit_lifetime` op **Non-consumable** zetten (Product catalog → Products → screenlimit_lifetime). Sinds SDK 10 wordt een eenmalig product dat op consumable staat verbruikt, en dan kan niemand het herstellen.
- [ ] Jezelf als licentietester toevoegen en een aankoop testen zonder echt geld

## 4. Verklaringen bij het indienen (`docs/PLAY-RELEASE.md`, hoofdstuk 4 en 5)
- [x] Demonstratievideo opnemen (draaiboek in hoofdstuk 5) en op YouTube zetten als "Niet vermeld"
- [ ] Play Console → App-content → **Inloggegevens**: de uitleg voor de beoordelaar vervangen (tekst in `docs/PLAY-RELEASE.md`, hoofdstuk 4, "App access"). De oude noemde de Scroll limit nog Premium en een proefweek van 7 dagen.
- [ ] Play Console → App-content → **Veiligheid van gegevens**: bij E-mailadres alleen de doelen App-functionaliteit en Fraudepreventie, beveiliging en naleving (deel E van de opdracht voor Claude in Chrome). De app vraagt geen mailadres meer voor tips.
- [ ] Verklaring toegankelijkheid (Accessibility API) met de video
- [ ] Verklaring foreground service (Special use) met dezelfde video

## 5. Beslissingen die nog open staan
- [x] Nieuwe widgets kiezen (2026-12-24): “Alles in één”, met een groen balkje als Focus loopt. Gebouwd, met een eigen stap in de start. “Totale schermtijd” blijft de tweede keuze. De andere voorbeelden: https://claude.ai/artifact/McivrsSXmksNLUNYG59RYu
- [x] Gratis versie houden of niet? Middenweg gekozen en gebouwd (2026-12-22): 1 app gratis, eerste maand gratis bij het jaarabonnement.
- [x] Wat is gratis en wat is Premium? (2026-12-23) Eén app helemaal gratis, zonder halve functies: pauze, App limit, Scroll limit op je eigen tijd, blokken en Focus. Premium: al je apps, Strict mode, elke website en de weekanalyse.
- [ ] Idee, voor na de lancering: standen (School, Werk, Weekend), met één tik andere apps en limieten. Past bij Premium, want je hebt er pas iets aan met meer apps.
- [ ] Idee: laat na een week zien hoeveel tijd er in de rustende apps ging (“TikTok: 3u 10m zonder pauze”). Eigen cijfers zijn de eerlijkste reden voor Premium.
- [ ] **Play Console: proefperiode van 7 naar 30 dagen** (Geoff, 5 minuten): nieuwe aanbieding `trial-30d` maken en `trial-7d` uitzetten, voor `screenlimit_premium` en `screenlimit_student`. Stappen in `docs/PREMIUM-SETUP.md`.
- [ ] Bij ongeveer 1.000 downloads en een score van 4,5: voor nieuwe klanten de versie zonder gratis deel testen, en in RevenueCat vergelijken.
- [ ] Meten in de app? (Geoffs vraag, 2026-12-22) Advies: nu een verslagknop voor de testers (zij zien alles voor het versturen), na de lancering anoniem tellen na een ja, accounts samen met de iPhone-versie, geen trackers.
- [ ] Advertenties in de gratis versie? (Geoffs vraag, 2026-12-22) Advies: niet doen. Schatting per 1.000 downloads in het eerste jaar: advertenties €40 tot €150, Premium €250 tot €590 (reken voor Android met de onderkant: het RevenueCat-rapport van 2026 noemt 0,9% kopers op Google Play). Google verbiedt advertenties op het pauzescherm, en “geen advertenties, geen trackers” staat in de app, op de site en in de Play Store. Beter: een tweede kans op de proefweek na het eerste weekbericht.
- [ ] Kiezen: minder technisch, zes plekken met opties om aan te tikken (2026-12-22): https://claude.ai/artifact/3XfYySkExAS1fDXbVbdaBg (advies: 1A + 1B, 2A, 3A, 4B, 5A, 6A). Bouwen in de test-app, daarna pas in de echte app. Het betaalscherm blijft in de start: volgens het RevenueCat-rapport van 2025 begint ruim 8 op de 10 proefweken op de dag van installeren.
- [ ] Kies je straks een indeling uit de test-app (Eenvoudig of Regels): dan eerst de stand van de echte app erin halen. De test-app is van vóór 23 december en heeft nog drie gratis apps, zeven proefdagen en de 7-dagenchallenge.
- [ ] Technische woorden vervangen (tabel onderaan datzelfde bord), in vier talen, samen met de keuze hierboven.
- [ ] Oud Focus-scherm `src/app/settings/deep-pause.tsx` weghalen: er leidt geen knop meer naartoe. Wacht op Geoffs ja.
- [ ] Kiezen uit de ideeënlijst (tien ideeën met plaatjes, 2026-12-22): https://claude.ai/artifact/LMT3UnYw5rRLvFDNeVpwZz (advies: eerst “Alleen dit filmpje” + “Nog één filmpje”, dan de QR-code voor Focus, dan “de nacht volgt je wekker”; hooguit drie tegelijk)
- [ ] Kiezen: hoe delen we de app in? Klikbaar voorstel met A, B en C: https://claude.ai/artifact/Vwyc7MPnKEBksv2NEiAbcW en D, “het werkt gewoon”: https://claude.ai/artifact/K7zA4gCnp3t726hESedzyS (advies: D voorop, met A erachter onder “Alles zelf regelen”; vóór de lancering)
- [ ] Lanceerdatum: de planning noemt 5 januari. Met een persoonlijk Google-account kan dat niet: 14 dagen testen met 12 testers, dan keurt Google de aanvraag (meestal binnen 7 dagen). Vandaag starten betekent op zijn vroegst rond 12 januari live
- [ ] Play Console: landen kiezen (advies: EU, CH, VK, IE, VS, CA, AU) en ronde dollarprijzen zetten (`docs/PREMIUM-SETUP.md`)
- [ ] Versie 1 kleiner maken? Claude maakt een voorstel welke functies aan blijven en welke voorlopig uit gaan (uitzetten kan met één schakelaar, de code blijft)
- [x] Studentencheck: D1-database `screenlimit-students` (EU) gekoppeld
- [ ] Lifetime: kies een einddatum voor het lanceringsaanbod (€59,99 i.p.v. €119,99). Daarna: prijs in Play Console naar €119,99 en `LIFETIME_OFFER` op `false`.
- [x] Gratis voorproefje van het weekrapport voor gratis gebruikers (gebouwd 12-12)
- [ ] De naam: er bestaan al een kinder-app “ScreenLimit: Kids Mode & Timer” in Google Play en een gestopt programma met een Wikipedia-pagina (24 december 2026). Advies: de naam houden en altijd voluit schrijven. Wil je toch een andere, beslis dat vóór de lancering. Uitleg in `docs/seo/AI-VERMELDINGEN.md`.
- [ ] YouTube: een kanaal voor ScreenLimit koppelen in Buffer (gratis tot 3 kanalen, je gebruikt er 2). AI's gebruiken YouTube vaak als bron; Instagram en TikTok stonden in het onderzoek niet tussen de bronnen. Daarna zet Claude de video's er vanzelf op.

## 6. Na de lancering (`docs/store/LISTING.md`, "Na de lancering")
- [ ] iPhone-versie: eigen gesprek https://claude.ai/code/session_01PsatrXRLyJ5Ucvv2QdcYm3, branch `iphone`, bouwopdracht `docs/IPHONE.md` op die branch (2026-12-22). Eerst alleen het uitzoekwerk en de tekeningen. Geoff regelt: Apple Developer-account (€ 99 per jaar), Apple's toestemming voor Family Controls (voor de app en voor elk los onderdeel), en een iPhone om op te testen.
- [ ] Website (doet Claude): overal “January 2027” en “januari 2027” vervangen, de wachtlijst wordt een knop naar Google Play, en de regel Status op `/about` en `/nl/about` bijwerken
- [ ] De mails uit de vrijdagse perstaak versturen naar de schrijvers van lijstjes, en elke maand de vijf vragen uit `docs/seo/AI-VERMELDINGEN.md` aan ChatGPT en Gemini stellen
- [ ] Store listing experiment: korte beschrijving, daarna screenshots (elk minstens 7 dagen)
- [ ] Reviews beantwoorden in Play Console
- [ ] Na een maand de zoektermen bekijken en de tekst bijstellen
