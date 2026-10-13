# ScreenLimit in Google Play zetten

Voor Geoff. Dit is het hele pad van "de APK werkt op mijn telefoon" naar "ScreenLimit staat
in Google Play". Doe het in deze volgorde; bij elke stap staat wat je moet invullen. Teksten
in `codeblokken` kun je zo kopiëren.

Reken op **4 tot 6 weken** in totaal: vooral door de verplichte testperiode van 14 dagen en de
beoordeling door Google.

---

## 0. Eerst: werkt de app?

Test eerst de APK op je eigen telefoon (zie `TESTING.md`) en de Premium-testversie
(`npm run build:apk:premium`). Pas als dat goed gaat, heeft Play zin.

---

## 1. Een ontwikkelaarsaccount (eenmalig, € 25)

1. Ga naar [play.google.com/console](https://play.google.com/console) en maak een account.
2. Kies het **type account**. Dit is belangrijk:
   - **Organisatie** (met je KvK-inschrijving): je hebt een **D-U-N-S-nummer** nodig. Dat
     vraag je gratis aan via Google Play Console zelf of via dnb.com; het duurt meestal een
     paar dagen tot twee weken. **Voordeel: je hoeft niet de verplichte test met 12 testers
     te doen** (stap 6), en je bedrijfsnaam staat in de winkel in plaats van je eigen naam.
   - **Persoonlijk**: sneller, maar je naam en land zijn zichtbaar, en je **moet** eerst
     14 dagen testen met minstens 12 testers voordat je mag publiceren.
3. Google controleert je identiteit (paspoort/ID). Reken op een paar dagen.

**Advies:** heb je al een KvK-nummer, kies dan Organisatie. Zo niet: begin persoonlijk en
start stap 6 zo vroeg mogelijk.

---

## 2. De app aanmaken

In Play Console: **Create app**.

| Veld | Invullen |
|---|---|
| App name | `ScreenLimit – App Blocker` |
| Default language | English (United Kingdom) – en-GB |
| App or game | App |
| Free or paid | Free (Premium verkoop je via in-app aankopen) |
| Declarations | Beide vinkjes aan (beleid en Amerikaanse exportregels) |

Daarna voeg je bij **Store presence → Main store listing → Manage translations** het
**Nederlands (nl-NL)** toe, en eventueel ook **Nederlands (België)** met dezelfde tekst.

---

## 3. De winkelpagina (Store listing)

### Afbeeldingen (staan al klaar in `docs/store/`)

| Wat | Bestand |
|---|---|
| App icon (512 × 512) | `docs/store/play-icon-512.png` |
| Feature graphic (1024 × 500) | `docs/store/play-feature-graphic.png` |
| Phone screenshots, Engels | `docs/store/screenshots/en/01 … 08` |
| Phone screenshots, Nederlands | `docs/store/screenshots/nl/01 … 08` |

Upload de screenshots in de volgorde van de nummers.

### Engels (en-GB)

**App name** (25/30 tekens)
```
ScreenLimit – App Blocker
```

**Short description** (73/80)
```
Pause before you scroll. Block apps, hide Reels, think before you ask AI.
```

**Full description**
```
Take back your attention.

ScreenLimit puts a short pause between the impulse and the app, so you choose what happens next. Gentle when you want it, firm when you need it.

Most phone use is habit: the hand is faster than the thought. ScreenLimit gives the thought a moment to catch up — without lectures, streaks or guilt.

BLOCK YOUR WAY
• Pause: breathe with the shield before Instagram, TikTok, YouTube or any app you choose, a little longer each time you open it that day. See your time today in everyday things. Then let it go, or continue for 5, 10 or 15 minutes.
• Focus now: one tap and your apps rest for a while.
• Scheduled blocks: bedtime, study, deep work — blocks that start on their own.
• Strict mode: a block you can't stop halfway. Still need an app? Wait 15 minutes first: the urge usually passes on its own.
• Websites: the same blocks for sites in your browser.
• Doomscroll limit: a pause in the middle of a long scroll, sooner late at night.
• Gambling and adult sites: closed in your browser, free for everyone. Lock it in for days or for good, let a friend hold the key, and find free, anonymous help lines right on the block screen.

FEED FILTER
Keep the app, lose the feed. Hide Reels, Explore, Shorts and For You, while messages, search and profiles keep working.

HONEST NUMBERS
Measured by Android itself, never guessed, and compared with your own week before ScreenLimit. Start with a 7-day challenge and see how much time you win back.

PRIVATE BY DESIGN
• No account needed.
• Your usage stays on your phone. It is never uploaded.
• No ads, no trackers, no analytics.
• Uninstall anytime. Your phone stays yours.

FREE AND PREMIUM
Free for good: pauses before 3 apps, your daily limit, 1 scheduled block, focus up to 30 minutes, the doomscroll pause, and blocking gambling and adult sites.
Premium adds every app and block, Strict mode, Feed filter, websites, your full weekly report and all your time back. €39.99 a year with 7 days free, or €6.99 a month. Students €19.99 a year.

HOW SCREENLIMIT USES ACCESSIBILITY
ScreenLimit uses Android's Accessibility Service to notice which app you open, so a pause can appear at that moment. For the Doomscroll limit it also counts how far you scroll in the apps you chose (distance only, never what is on screen), and can lay a dimming layer over the screen after a long scroll. If you switch on Feed filter or website blocking, it also checks which screen of those apps is open, or the address in your browser. It never reads your messages or what you type, never taps or types for you, and sends nothing anywhere. You are asked for permission first, and you can switch it off at any time.

ScreenLimit is for everyone aged 13 and over. It is not a medical device and makes no medical claims.
```

### Nederlands (nl-NL)

**App name** (28/30)
```
ScreenLimit – Apps blokkeren
```

**Short description** (78/80)
```
Pauze voor je scrolt. Blokkeer apps, verberg Reels, denk na voor je AI vraagt.
```

**Full description**
```
Neem je aandacht terug.

ScreenLimit zet een korte pauze tussen de impuls en de app, zodat jij kiest wat er gebeurt. Zacht als je dat wilt, streng als het moet.

Het meeste telefoongebruik is gewoonte: je hand is sneller dan je gedachte. ScreenLimit geeft je gedachte even de tijd om bij te komen — zonder preken, reeksen of schuldgevoel.

BLOKKEER OP JOUW MANIER
• Pauze: adem even mee met het schild vóór Instagram, TikTok, YouTube of elke app die je kiest, elke keer dat je hem die dag opent iets langer. Zie je tijd van vandaag in gewone dingen. Laat hem gaan, of ga door voor 5, 10 of 15 minuten.
• Nu focussen: één tik en je apps rusten even.
• Geplande blokken: bedtijd, studeren, diep werk — blokken die vanzelf beginnen.
• Strikte modus: een blok dat je niet halverwege stopt. Toch een app nodig? Eerst 15 minuten wachten: de zin gaat meestal vanzelf weg.
• Websites: dezelfde blokken voor sites in je browser.
• Doomscroll limit: een pauze midden in een lange scrollsessie, ’s avonds laat eerder.
• Gok- en 18+-sites: dicht in je browser, gratis voor iedereen. Zet het dagen of voorgoed vast, laat een vriend de sleutel bewaren, en vind gratis, anonieme hulplijnen direct op het blokkadescherm.

FEED FILTER
Houd de app, verlies de feed. Verberg Reels, Verkennen, Shorts en Voor jou, terwijl berichten, zoeken en profielen gewoon werken.

EERLIJKE CIJFERS
Gemeten door Android zelf, nooit geschat, en vergeleken met je eigen week vóór ScreenLimit. Begin met een 7-dagenchallenge en zie hoeveel tijd je terugwint.

PRIVACY ZIT IN HET ONTWERP
• Geen account nodig.
• Je gebruik blijft op je telefoon. Het wordt nooit geüpload.
• Geen advertenties, geen trackers, geen analytics.
• Altijd te verwijderen. Je telefoon blijft van jou.

GRATIS EN PREMIUM
Voor altijd gratis: pauzes vóór 3 apps, je daglimiet, 1 gepland blok, focus tot 30 minuten, de doomscrollpauze, en gok- en 18+-sites blokkeren.
Premium voegt toe: elke app en elk blok, strikte modus, Feed filter, websites, je volledige weekrapport en al je teruggewonnen tijd. € 39,99 per jaar met 7 dagen gratis, of € 6,99 per maand. Studenten € 19,99 per jaar.

ZO GEBRUIKT SCREENLIMIT TOEGANKELIJKHEID
ScreenLimit gebruikt de toegankelijkheidsservice van Android om te zien welke app je opent, zodat er op dat moment een pauze kan verschijnen. Voor de Doomscroll limit telt hij ook hoe ver je scrollt in de apps die je koos (alleen de afstand, nooit wat er op het scherm staat), en kan hij na een lange scrollsessie het scherm dimmen. Zet je Feed filter of websites blokkeren aan, dan kijkt hij ook welk scherm van die apps open is, of welk adres in je browser. Hij leest nooit je berichten of wat je typt, tikt of typt nooit voor je, en stuurt niets ergens naartoe. Je geeft eerst zelf toestemming, en je kunt het altijd uitzetten.

ScreenLimit is voor iedereen vanaf 13 jaar. Het is geen medisch hulpmiddel en doet geen medische claims.
```

### Overige velden

| Veld | Invullen |
|---|---|
| App category | Productivity |
| Tags | Digital wellbeing, Productivity, Focus |
| Email | `hello@screenlimit.com` (verplicht, is openbaar) |
| Website | `https://getscreenlimit.com` |
| Privacy policy | `https://getscreenlimit.com/privacy` |

---

## 4. App content (de verplichte verklaringen)

Te vinden onder **Policy and programs → App content**. Vul ze allemaal in.

### Privacy policy
`https://getscreenlimit.com/privacy`

### App access
Kies **All or some functionality is restricted** en voeg deze uitleg toe (Engels):
```
No login is needed. On first launch the app walks through a short setup. To see a pause: pick Instagram (or any installed app) on the "What pulls you in?" step, allow the Accessibility Service when asked (the app explains what it does on the screen before), then open that app — the ScreenLimit pause appears. Premium features (Strict mode, Feed filter, websites) are behind a subscription with a 7-day free trial on the yearly plan; the free version works without any purchase.
```

### Ads
**No, my app does not contain ads.**

### Content rating (vragenlijst van IARC)
- E-mailadres invullen, categorie: **All other app types** (Utility, Productivity…).
- Geweld, seks, grof taalgebruik, drugs, gokken: overal **No**.
- Can users interact or exchange content? **No** (de kring bestaat nog niet).
- Shares user's physical location? **No**.
- Allows purchase of digital goods? **Yes**.
- Uitkomst wordt ongeveer "PEGI 3 / Everyone".

### Target audience and content
- Leeftijdsgroepen: **13-15, 16-17 en 18 and over** (niet de groepen onder 13: dan valt de app
  onder Google's Families-beleid, met veel extra eisen; zie DECISIONS.md, 2026-09-28).
- Appeal to children: **No**.

### News app, COVID-19, Government app, Financial features, Health
Allemaal **No**. (Bij Health: ScreenLimit is geen gezondheidsapp; kies "My app does not
have any health features" of het dichtst daarbij.)

### Data safety
Al het gebruik blijft op de telefoon. Alleen de betaaldienst (RevenueCat, via Google Play)
ziet iets, plus het e-mailadres als iemand dat zelf intypt op de kaart "Eén korte tip per
week". Vul in:

| Vraag | Antwoord |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data encrypted in transit? | **Yes** |
| Do you provide a way for users to request that their data is deleted? | **Yes** — `https://getscreenlimit.com/delete-account` |

Gegevenstypen die je aanvinkt:

| Type | Collected | Shared | Waarvoor | Verplicht? |
|---|---|---|---|---|
| Financial info → **Purchase history** | Yes | No | App functionality | Required (alleen bij kopen) |
| Device or other IDs (anoniem RevenueCat-id; ook gebruikt om uitnodigingen te tellen) | Yes | No | App functionality | Required |
| Personal info → **Email address** | Yes | No | Developer communications, Marketing | **Optional** |

Het e-mailadres gaat naar Brevo (onze mailingdienst). Brevo verwerkt het in opdracht van jou
(verwerker), dus dat telt bij Google níet als "shared". Zet je `NEWSLETTER_ENABLED` in
`src/config/features.ts` op `false`, dan vervalt deze regel.

Alles anders (locatie, contacten, berichten, app-activiteit, webgeschiedenis…): **niet
aanvinken** — het blijft op de telefoon en telt daarom niet als "verzameld".
Controleer bij het invullen de actuele uitleg van RevenueCat ("Google Play data safety"
in hun documentatie); zij houden die bij.

#### Als het account aangaat (de Supabase-sleutels in EAS)
Zonder de sleutels uit `docs/ACCOUNTS-SETUP.md` toont de app geen account en verandert er
niets. Staan ze erin, dan bewaart Supabase (EU, Frankfurt) per account het e-mailadres, een
account-id, of iemand "Send me tips" aanvinkte (en wanneer) en de app-taal. Nooit schermtijd
of apps. Werk dan het formulier bij:

| Type | Collected | Shared | Waarvoor | Verplicht? |
|---|---|---|---|---|
| Personal info → **Email address** | Yes | No | **Account management**, Developer communications, Marketing | **Optional** |
| Personal info → **User IDs** (het account-id) | Yes | No | Account management | **Optional** |

- De regel "Email address" bestond al (de tipkaart): vink daar nu ook **Account management** aan.
- Bij Google-inloggen geeft Google ook naam en profielfoto mee. De app gebruikt die niet, maar
  Supabase zet ze wel in de accountgegevens. Vink daarom ook **Personal info → Name** aan
  (Collected, Optional, Account management).
- Bij **Data deletion** (onderaan het formulier): "Users can request that their account is
  deleted" → **Yes**, met de link `https://getscreenlimit.com/delete-account`. In de app zelf
  kan het ook: Instellingen → Account → Delete my account. Google Play eist allebei.
- Supabase verwerkt in onze opdracht (verwerker), dus "Shared" blijft **No**. Sluit de
  verwerkersovereenkomst (DPA) van Supabase af, zie `docs/ACCOUNTS-SETUP.md`.

#### Als Detox Together aangaat (`DETOX_TOGETHER_ENABLED`)
Zolang de schakelaar uit staat verandert er niets aan het formulier hierboven. Zet je hem
aan (en staat de D1-database van de website, zie `website/README.md`), werk dan vóór je de
build uploadt het formulier bij. Wie in een groep zit stuurt dan naar onze server (Cloudflare,
database in de EU): een zelfgekozen naam, de naam van de groep, optioneel een zin "waarom ik
meedoe", de tekst van de weddenschap, zwaaien, badges, de startdagen van de rondes, en per
afgelopen dag alleen "kept" of "bent". Nooit minuten, apps, tijden of het doel zelf.

Vink extra aan:

| Type | Collected | Shared | Waarvoor | Verplicht? |
|---|---|---|---|---|
| Personal info → **Name** (de zelfgekozen naam in de groep) | Yes | No | App functionality | **Optional** |
| App activity → **App interactions** (dagstip kept/bent, zwaaien, badges) | Yes | No | App functionality | **Optional** |
| App activity → **Other user-generated content** (naam groep, "waarom", weddenschap) | Yes | No | App functionality | **Optional** |

- "Shared" blijft **No**: de vrienden in de groep zien het omdat de gebruiker daar zelf om
  vraagt, en Google telt zo'n door de gebruiker gestarte overdracht niet als delen.
  Cloudflare verwerkt in onze opdracht (verwerker), net als Brevo.
- "Device or other IDs" stond al aangevinkt; zet bij "Waarvoor" ook nu alleen App functionality.
- De zin "Alles anders (… app-activiteit …): niet aanvinken" hierboven geldt dan niet meer
  voor app-activiteit; wel nog voor locatie, contacten, berichten en webgeschiedenis.
- **Deletion**: blijft **Yes**. In de app: onderaan je groep → "Leave quietly" wist alles
  meteen. Leden die 30 dagen weg zijn en lege groepen wist de server zelf (cron, dagelijks).
- **Target audience**: Detox Together is 16+; de app vraagt de leeftijd bij aansluiten en
  bewaart die niet. De doelgroep van de app zelf blijft 13+.
- De privacypagina (`/privacy`), Instellingen → About & privacy en de handleiding tonen de
  Detox-tekst vanzelf zodra de schakelaar aan staat (via de "off"-lijst van de handleiding).

### Foreground service (Android 14+)
ScreenLimit heeft een reservedienst die draait als de toegankelijkheidsservice uit staat.
Onder **App content → Foreground service permissions**: kies **Special use** en schrijf:
```
Detects which app is in the foreground so the pause the user set up can be shown. It only runs when the user has chosen apps to pause and the Accessibility Service is switched off or unavailable (for example in Android's Advanced Protection mode). It shows a persistent notification while running and can be stopped by the user at any time.
```
Video: zie stap 5, dezelfde video werkt voor beide verklaringen.

### Toegankelijkheid (Permissions declaration → Accessibility API)
Dit is de belangrijkste. Google keurt het gebruik van de toegankelijkheidsservice alleen goed
met een duidelijke uitleg in de app (die zit er: het onboardingscherm "Hoe ScreenLimit weet
wanneer je een app opent", met vinkje) en deze verklaring.

**Is your app an accessibility tool?** → **No** (klopt: de app zet `isAccessibilityTool`
bewust niet aan).

**Beschrijving** (Engels):
```
ScreenLimit helps people use their phone more consciously by showing a short pause before apps they chose themselves (for example Instagram or TikTok), and blocks during hours they set themselves. The Accessibility Service is used for one core purpose: to notice which app has just come to the foreground (TYPE_WINDOW_STATE_CHANGED, package name only), so the pause or block screen can appear at that moment. For the Doomscroll limit (on by default, can be switched off) it receives scroll events (TYPE_VIEW_SCROLLED) for the user-selected apps only, to count scroll distance in pixels — no content — and it can draw a non-interactive dimming overlay (TYPE_ACCESSIBILITY_OVERLAY, never taking touches) that is removed as soon as the user leaves the app. Only when the user switches on two optional features does it look further: Feed filter checks which screen of the user-selected apps is open (to hide Reels or Shorts), and website blocking (the user's own list and the optional gambling and adult site categories) reads only the address bar of listed browsers, never the page. The service never reads messages or text input, never performs actions or gestures on behalf of the user, and sends no data off the device. Before the service is enabled, the app shows a prominent disclosure explaining exactly this and asks for explicit consent. Users can switch the service off at any time; the app then falls back to usage access, with slower detection.
```

---

## 5. De demonstratievideo (voor toegankelijkheid en foreground service)

Google wil een video (YouTube, "Niet vermeld" is goed) van maximaal ~2 minuten.
Neem hem op met de schermopname van je telefoon, zet de telefoon op **Engels**.

**Draaiboek**

1. (0:00) Open ScreenLimit na een verse installatie. Laat het welkomscherm zien.
2. (0:10) Loop door de onboarding tot het scherm **"How ScreenLimit knows when you open an
   app"**. Blijf 5 seconden stilstaan zodat de uitleg leesbaar is.
3. (0:25) Vink **"I understand, and I allow…"** aan, tik **Open settings**, zet
   ScreenLimit aan in de Android-instellingen, en ga terug.
4. (0:45) Kies Instagram (of een andere app) als app om te pauzeren. Rond de onboarding af.
5. (1:00) Ga naar het beginscherm en **open Instagram**: de ScreenLimit-pauze verschijnt.
   Tik **Close Instagram**.
6. (1:30) Laat in **Settings → About & privacy** zien dat berichten nooit gelezen worden.
7. (1:40) Zet in de Android-instellingen de toegankelijkheidsservice **uit**, open
   Instagram opnieuw: de pauze komt nog steeds (via de reservedienst, met een melding
   "ScreenLimit is watching"). Dat laat de foreground service zien.

Geen voice-over nodig. Zet de link bij beide verklaringen.

---

## 6. Testen: intern en daarna gesloten test

### Build maken
```bash
npx eas build --platform android --profile production
```
Dat maakt een **AAB** (geen APK). Het versienummer telt vanzelf op (dat regelt EAS).

De **eerste** keer upload je het AAB **met de hand**: **Testing → Internal testing → Create
new release**, sleep het bestand erin. Laat Google het ondertekenen ("Play App Signing" —
aanzetten, dat is de standaard). Later kan het automatisch met `npx eas submit`.

### Interne test (direct, tot 100 mensen)
Voor jezelf en een paar vrienden: geen beoordeling nodig, binnen een uur beschikbaar.
Voeg e-mailadressen toe onder **Testers**, deel de opt-in-link.

### Gesloten test (verplicht bij een persoonlijk account)
Google eist: **minstens 12 testers, 14 dagen achter elkaar aangemeld**, vóórdat je
productie mag aanvragen.

1. **Testing → Closed testing → Create track**, noem hem `beta`.
2. Testers: maak een **Google Group** (groups.google.com), bijvoorbeeld
   `screenlimit-beta@googlegroups.com`, en voeg die groep toe als testerslijst. Wie lid
   wordt van de groep, kan testen.
3. Wie? Begin met mensen die je kent, en mail de mensen van de wachtlijst die "Ik wil de
   bèta testen" aanvinkten (in Brevo: filter op `BETA = true`). Neem er **20** in plaats van
   12: niet iedereen blijft 14 dagen aangemeld.
4. Stuur ze dit (NL):
   ```
   Dank je dat je ScreenLimit wilt testen! Zo doe je mee:
   1. Word lid van de groep: [LINK NAAR GOOGLE GROUP]
   2. Open daarna deze link op je Android-telefoon en tik op "Tester worden": [OPT-IN-LINK]
   3. Installeer ScreenLimit via de Play Store-link op die pagina.
   Blijf minstens 14 dagen aangemeld en gebruik de app gewoon. Zie je iets raars?
   Stuur me een screenshot. Premium kun je 7 dagen gratis proberen.
   ```
5. Na 14 dagen: **Dashboard → Apply for production**. Google stelt een paar vragen over
   de test (hoe je testers vond, wat je verbeterde). Antwoord eerlijk en concreet.

Wat testers moeten doen en wat jij terugvraagt, staat in **`docs/TESTER-GUIDE.md`**: stuur Deel A mee in plaats van alleen de link.

Tip: de Premium-producten test je met **License testing** (Settings → License testing): voeg
de Google-accounts van testers toe, dan betalen ze niets bij een testaankoop.

---

## 7. Producten en prijzen

Maak de abonnementen en het eenmalige product aan zoals beschreven in
`docs/PREMIUM-SETUP.md` (namen moeten precies kloppen), en koppel RevenueCat. Dat kan al
tijdens de interne test.

---

## 8. Publiceren

1. **Production → Create new release**, kies het AAB dat in de gesloten test goed ging.
2. Landen: begin met **Nederland en België**, of meteen alle landen.
3. **Review release → Start rollout**. De eerste beoordeling duurt meestal 1–7 dagen; met
   een toegankelijkheidsverklaring kan het langer zijn.
4. Wordt het **afgewezen** om de toegankelijkheidsservice: lees de reden, pas de uitleg of
   de video aan en dien opnieuw in. Lukt het echt niet, dan kan ik een versie maken die
   alleen met gebruiksgegevens werkt (trager, maar zonder toegankelijkheidsservice).

---

## 9. Later: iPhone (Apple)

De iPhone-versie is een apart project; Android gaat voor. Wat er nodig is:

1. **Apple Developer Program**: € 99 per jaar, [developer.apple.com](https://developer.apple.com).
   Als organisatie ook hier een D-U-N-S-nummer (hetzelfde als bij Google).
2. **Family Controls-toestemming aanvragen.** Apple laat alleen apps met toestemming de
   Screen Time-functies gebruiken (apps blokkeren, afschermen). Aanvragen via
   `developer.apple.com/contact/request/family-controls-distribution`:
   - App-naam, bundle-id (bijvoorbeeld `com.getscreenlimit.app`), en uitleg:
     ```
     ScreenLimit helps people use their phone more consciously. Using the Screen Time API (FamilyControls with individual authorization, ManagedSettings and DeviceActivity), it shields apps the user chose themselves during hours they set, and shows a short pause before opening them. All data stays on the device; there is no account and no analytics.
     ```
   - Het duurt vaak een paar weken. Zonder deze toestemming kun je de app wel testen op
     je eigen iPhone, maar niet in de App Store zetten.
3. Technisch werkt iOS anders dan Android: geen toegankelijkheidsservice, maar Apple's
   eigen afschermscherm. De pauze en blokken zijn mogelijk; Feed filter
   (Reels verbergen) niet. Dat vraagt nieuwe native code in Swift.

---

## Checklist

- [ ] Ontwikkelaarsaccount (organisatie met D-U-N-S, of persoonlijk)
- [ ] App aangemaakt, Nederlands toegevoegd
- [ ] Winkelteksten EN + NL, icon, feature graphic, 6 screenshots per taal
- [ ] Privacybeleid online (website live, zie `website/README.md`)
- [ ] App access, Ads, Content rating, Target audience 13+, Data safety
- [ ] Foreground service- en toegankelijkheidsverklaring, met video
- [ ] Producten + RevenueCat (`docs/PREMIUM-SETUP.md`)
- [ ] Interne test
- [ ] Gesloten test: 12+ testers, 14 dagen (alleen persoonlijk account)
- [ ] Productie aangevraagd en gepubliceerd
