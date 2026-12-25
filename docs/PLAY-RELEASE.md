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
| App name | `ScreenLimit: Screen Time Guard` |
| Default language | English (United States) – en-US |
| App or game | App |
| Free or paid | Free (Premium verkoop je via in-app aankopen) |
| Declarations | Beide vinkjes aan (beleid en Amerikaanse exportregels) |

Daarna voeg je bij **Store presence → Main store listing → Manage translations** het
**Nederlands (nl-NL)**, **Duits (de-DE)** en **Frans (fr-FR)** toe, met de teksten en
afbeeldingen uit `docs/store/LISTING.md`. Dezelfde tekst kan ook bij Nederlands (België),
Duits (Oostenrijk, Zwitserland) en Frans (België, Canada).

---

## 3. De winkelpagina (Store listing)

Alle teksten, de keuze van de zoekwoorden en wat je na de lancering test staan in
**`docs/store/LISTING.md`**: daar kopieer je ze uit.

| Wat | Bestand |
|---|---|
| App icon (512 × 512) | `docs/store/play-icon-512.png` |
| Feature graphic (1024 × 500), Engels | `docs/store/feature-graphic-en.jpg` |
| Feature graphic, Nederlands | `docs/store/feature-graphic-nl.jpg` |
| Phone screenshots (1080 × 1920), Engels | `docs/store/screenshots/en/01.jpg … 08.jpg` |
| Phone screenshots, Nederlands | `docs/store/screenshots/nl/01.jpg … 08.jpg` |

Upload alle acht screenshots **in volgorde**. 1, 2 en 3 vormen samen één beeld (de grote
telefoon loopt door), en de lijn van de baan loopt door tot en met 8. Aanpassen kan met de
scripts in `docs/store/source/`.

---

## 4. App content (de verplichte verklaringen)

Te vinden onder **Policy and programs → App content**. Vul ze allemaal in.

### Privacy policy
`https://getscreenlimit.com/privacy`

### App access
Kies **All or some functionality is restricted** en voeg deze uitleg toe (Engels, onder de 500 tekens).
Bijgewerkt op 2026-12-23: had je de oude al ingevuld, vervang hem dan.
```
No login needed. After a short setup: pick one app (for example Instagram), allow the Accessibility Service when asked (the app explains it first), continue with the free version, then open that app: the ScreenLimit pause appears. Free works for one app, with its pause, limits, blocks and Focus; the Today tab shows which one. More apps, Strict mode, Site block and the full week need a subscription; the first month of the yearly plan is free.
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
ziet iets, plus het mailadres van een school, als iemand om de studentenprijs vraagt. Vul in:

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
| Personal info → **Email address** (alleen het schooladres van de studentencheck) | Yes | No | App functionality, Fraud prevention, security and compliance | **Optional** |

Het schooladres gaat naar Brevo (onze mailingdienst), die er de code naartoe stuurt. Brevo doet
dat in opdracht van jou (verwerker), dus dat telt bij Google níet als "shared". Wij bewaren alleen
een onherkenbare vingerafdruk, zodat één adres de studentenprijs maar één keer opent.

**Aangepast op 24 december 2026:** tot versie 15 vroeg de app ook een e-mailadres voor tips. Dat
is weg. Zet in Play Console bij E-mailadres de doelen **Berichten van de ontwikkelaar** en
**Advertenties of marketing** uit, en **App-functionaliteit** en **Fraudepreventie, beveiliging en
naleving** aan.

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

- De regel "Email address" bestond al (de studentencheck): vink daar nu ook **Account management**,
  **Developer communications** en **Marketing** aan.
- Bij Google-inloggen geeft Google ook naam en profielfoto mee. De app gebruikt die niet, maar
  Supabase zet ze wel in de accountgegevens. Vink daarom ook **Personal info → Name** aan
  (Collected, Optional, Account management).
- Bij **Data deletion** (onderaan het formulier): "Users can request that their account is
  deleted" → **Yes**, met de link `https://getscreenlimit.com/delete-account`. In de app zelf
  kan het ook: Instellingen → Account → Delete my account. Google Play eist allebei.
- Supabase verwerkt in onze opdracht (verwerker), dus "Shared" blijft **No**. Sluit de
  verwerkersovereenkomst (DPA) van Supabase af, zie `docs/ACCOUNTS-SETUP.md`.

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
ScreenLimit helps people use their phone more consciously by showing a short pause before apps they chose themselves (for example Instagram or TikTok), and blocks during hours they set themselves. The Accessibility Service is used for one core purpose: to notice which app has just come to the foreground (TYPE_WINDOW_STATE_CHANGED, package name only), so the pause or block screen can appear at that moment. For the Scroll limit (on by default, can be switched off) it receives scroll events (TYPE_VIEW_SCROLLED) for the user-selected apps only, to count scroll distance in pixels — no content — and it can draw a non-interactive dimming overlay (TYPE_ACCESSIBILITY_OVERLAY, never taking touches) that is removed as soon as the user leaves the app. Only when the user switches on Site block (the user's own list and the optional gambling and adult site categories) does it look further: it then reads only the address bar of listed browsers, never the page. The service never reads messages or text input, never performs actions or gestures on behalf of the user, and sends no data off the device. Before the service is enabled, the app shows a prominent disclosure explaining exactly this and asks for explicit consent. Users can switch the service off at any time; the app then falls back to usage access, with slower detection.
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
   Tik **Do something else**.
6. (1:30) Laat in **Settings → About & privacy** zien dat berichten nooit gelezen worden.
7. (1:40) Zet eerst in ScreenLimit bij Settings → Permissions **Show on top of other apps** aan (de start
   vraagt daar sinds 24 december 2026 niet meer om; de reservedienst heeft het nodig).
   Zet dan in de Android-instellingen de toegankelijkheidsservice **uit**. Open daarna
   **eerst ScreenLimit één keer** (Android laat de reservedienst niet vanuit de achtergrond
   starten), ga naar het beginscherm en open Instagram opnieuw: de pauze komt nog steeds, via
   de reservedienst, met een melding van ScreenLimit. Trek de meldingenbalk even omlaag. Dat
   laat de foreground service zien. Werkt het niet: geef ScreenLimit gebruikstoegang
   (Instellingen → Apps → Speciale app-toegang → Gebruikstoegang → ScreenLimit).

Geen voice-over nodig. Zet de link bij beide verklaringen.

---

## 6. Testen: intern en daarna gesloten test

### Build maken
```bash
npx eas build --platform android --profile production
```
Dat maakt een **AAB** (geen APK). Het versienummer telt vanzelf op (dat regelt EAS).

Zijn de gratis bouwbeurten van Expo op (zoals in december 2026; op de 1e van de maand komen er nieuwe)?
Dan bouwt Claude het bestand zelf, met dezelfde sleutel en zonder kosten: `bash scripts/build-local.sh`.
Versie 18 is zo gemaakt.

De **eerste** keer upload je het AAB **met de hand**: **Testing → Internal testing → Create
new release**, sleep het bestand erin. Laat Google het ondertekenen ("Play App Signing" —
aanzetten, dat is de standaard). Later kan het automatisch met `npx eas submit`.

### Release-opmerkingen (plakken bij "Nieuwe release maken")

Versiecode 18 (2026-12-24); 7 tot en met 17 kun je overslaan. Plak alleen de talen die je in Play Console hebt toegevoegd. Zet eerst de
proefperiode op 30 dagen (`docs/PREMIUM-SETUP.md`), dan klopt "1 maand gratis" meteen.

```
<en-US>
- More for free: as many blocks as you like, Focus up to 4 hours and your own Scroll limit, for one app of your choice.
- Premium is every app, plus Strict mode, Site block and your full week. The first month of the yearly plan is free.
- Choose another free app and your blocks go along.
- Clearer words when Android switches ScreenLimit off, and tidier screens on small phones.
- Simpler: the 7-day challenge is gone.
- ScreenLimit no longer needs storage access.
</en-US>
<nl-NL>
- Meer gratis: zoveel blokken als je wilt, Focus tot 4 uur en je eigen Scroll limit, voor één app die jij kiest.
- Premium is voor al je apps, met Strict mode, Site block en je hele week erbij. De eerste maand van het jaarabonnement is gratis.
- Kies je een andere gratis app, dan gaan je blokken mee.
- Duidelijker als Android ScreenLimit uitzet, en nettere schermen op kleine telefoons.
- Eenvoudiger: de 7-dagenchallenge is weg.
- ScreenLimit heeft geen toegang tot opslag meer nodig.
</nl-NL>
<de-DE>
- Mehr gratis: so viele Sperren, wie du willst, Focus bis 4 Stunden und dein eigenes Scroll limit, für eine App deiner Wahl.
- Premium gilt für alle deine Apps, dazu Strict mode, Site block und deine ganze Woche. Der erste Monat im Jahresabo ist gratis.
- Wählst du eine andere Gratis-App, kommen deine Sperren mit.
- Klarere Worte, wenn Android ScreenLimit ausschaltet, und aufgeräumtere Bildschirme.
- Einfacher: Die 7-Tage-Challenge ist weg.
- ScreenLimit braucht keinen Speicherzugriff mehr.
</de-DE>
<fr-FR>
- Plus de gratuit : autant de blocages que tu veux, Focus jusqu’à 4 heures et ta propre Scroll limit, pour une app de ton choix.
- Premium, c’est toutes tes apps, plus le Strict mode, le Site block et ta semaine complète. Le premier mois de l’abonnement annuel est gratuit.
- Tu choisis une autre app gratuite ? Tes blocages suivent.
- Des textes plus clairs quand Android désactive ScreenLimit.
- Plus simple : fini le défi de 7 jours.
- ScreenLimit n’a plus besoin d’accéder au stockage.
</fr-FR>
```

**Voor de volgende winkelversie (19, nog niet gebouwd):**

```
<en-US>
- New widget: see how much time each app has left, and start Focus with one tap.
- New on every pause: "Done for today" closes that app until 6 in the morning.
- Setup is shorter: two switches instead of four.
- Each kind of pause has its own fixed color, with an emergency button once a day. One fact a day is in Insights now.
</en-US>
<nl-NL>
- Nieuwe widget: zie hoeveel tijd elke app nog heeft, en start Focus met één tik.
- Nieuw op elke pauze: met “Vandaag niet meer” blijft die app dicht tot 6 uur ’s ochtends.
- Korter instellen: twee schakelaars in plaats van vier.
- Elke soort pauze heeft een vaste kleur, met één keer per dag een noodknop. Elke dag één feit vind je nu bij Inzichten.
</nl-NL>
<de-DE>
- Neues Widget: Sieh, wie viel Zeit jede App noch hat, und starte Focus mit einem Tipp.
- Neu in jeder Pause: „Heute nicht mehr“ lässt die App bis 6 Uhr morgens zu.
- Kürzere Einrichtung: zwei Schalter statt vier.
- Jede Art Pause hat ihre feste Farbe, mit einem Notfallknopf einmal am Tag. Jeden Tag ein Fakt steht jetzt unter Einblicke.
</de-DE>
<fr-FR>
- Nouveau widget : vois le temps qu’il reste à chaque app et lance Focus en une touche.
- Nouveau sur chaque pause : « Fini pour aujourd’hui » ferme l’app jusqu’à 6 h du matin.
- Configuration plus courte : deux boutons au lieu de quatre.
- Chaque type de pause a sa couleur fixe, avec un bouton d’urgence une fois par jour. Un fait par jour t’attend maintenant dans Bilan.
</fr-FR>
```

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
   Stuur me een screenshot. Eén app is gratis; Premium voor al je apps kun je een maand gratis proberen.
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
2. Landen (advies 2026-12-13): **de hele EU, Zwitserland, het VK, Ierland, de VS, Canada
   en Australië**. De app spreekt Engels, Nederlands, Duits en Frans, heeft hulplijnen voor
   al die landen en volgt het land van de telefoon (in de VS: 9:30 PM en voeten). Google laat prijzen
   automatisch in dollars, ponden en Zwitserse franken zien.
3. **Review release → Start rollout**. De eerste beoordeling duurt meestal 1–7 dagen; met
   een toegankelijkheidsverklaring kan het langer zijn.
4. Wordt het **afgewezen** om de toegankelijkheidsservice: lees de reden, pas de uitleg of
   de video aan en dien opnieuw in. Lukt het echt niet, dan kan ik een versie maken die
   alleen met gebruiksgegevens werkt (trager, maar zonder toegankelijkheidsservice).

---

## 9. Later: iPhone (Apple)

De iPhone-versie is een apart project; Android gaat voor. Het loopt in een eigen gesprek op de branch `iphone`
(sinds 2026-12-22), met de bouwopdracht in `docs/IPHONE.md` op die branch. Wat er nodig is:

1. **Apple Developer Program**: € 99 per jaar, [developer.apple.com](https://developer.apple.com).
   Als organisatie ook hier een D-U-N-S-nummer (hetzelfde als bij Google).
2. **Family Controls-toestemming aanvragen.** Apple laat alleen apps met toestemming de
   Screen Time-functies gebruiken (apps blokkeren, afschermen). Je vraagt het aan voor de app
   én voor elk los onderdeel ervan (Apple noemt dat extensies). Aanvragen via
   `developer.apple.com/contact/request/family-controls-distribution`:
   - App-naam, bundle-id (bijvoorbeeld `com.getscreenlimit.app`), en uitleg:
     ```
     ScreenLimit helps people use their phone more consciously. Using the Screen Time API (FamilyControls with individual authorization, ManagedSettings and DeviceActivity), it shields apps the user chose themselves during hours they set, and shows a short pause before opening them. All data stays on the device; there is no account and no analytics.
     ```
   - Het duurt vaak een paar weken. Zonder deze toestemming kun je de app wel testen op
     je eigen iPhone, maar niet in de App Store zetten.
3. Technisch werkt iOS anders dan Android: geen toegankelijkheidsservice, maar Apple's
   eigen afschermscherm. De pauze en blokken zijn mogelijk. Dat vraagt nieuwe native code in Swift.

---

## Checklist

- [ ] Ontwikkelaarsaccount (organisatie met D-U-N-S, of persoonlijk)
- [ ] App aangemaakt, Nederlands, Duits en Frans toegevoegd
- [ ] Winkelteksten EN + NL (`docs/store/LISTING.md`), icon, feature graphic, 8 screenshots per taal
- [ ] Privacybeleid online (website live, zie `website/README.md`)
- [ ] App access, Ads, Content rating, Target audience 13+, Data safety
- [ ] Foreground service- en toegankelijkheidsverklaring, met video
- [ ] Producten + RevenueCat (`docs/PREMIUM-SETUP.md`)
- [ ] Interne test
- [ ] Gesloten test: 12+ testers, 14 dagen (alleen persoonlijk account)
- [ ] Productie aangevraagd en gepubliceerd
