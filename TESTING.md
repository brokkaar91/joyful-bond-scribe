# TESTING.md — hoe je PauseLoop8 test op je eigen telefoon

Dit is de checklist voor Geoff. Alles wat hieronder staat moet je op een **echte
Android-telefoon** doen: de kern van de app (merken dat je een app opent) werkt
niet in een emulator en niet in Expo Go.

De volgorde volgt de fases uit SPEC.md. Loop ze van boven naar beneden af — als
fase 0 niet klopt, heeft de rest testen geen zin.

---

## Eerst: de app op je telefoon krijgen

Er zijn twee wegen. **Weg A is de makkelijkste** en heeft geen Android Studio
nodig.

### Weg A — Expo bouwt de APK in de cloud (aanbevolen)

Expo bouwt de app op hun servers en geeft je een link. Je hebt alleen Node en
een gratis Expo-account nodig; geen Android Studio, geen kabel.

```sh
npm install
npx eas login          # gratis account aanmaken kan op expo.dev
npx eas init           # maakt het Expo-project aan (eenmalig)
npm run build:apk      # bouwt de APK
```

> Let op: het gereedschap heet **`eas-cli`**, niet `eas`. Er bestaat op npm een
> onverwant pakketje dat toevallig `eas` heet en niets doet, dus `npx eas` werkt
> alleen als `eas-cli` echt geïnstalleerd is. Daarom staat het in dit project bij
> de dev-dependencies: na `npm install` werkt `npx eas` vanzelf. Buiten deze map
> gebruik je `npx eas-cli@latest ...` of installeer je het één keer met
> `npm install -g eas-cli`.

De `preview`-versie is een **APK die op zichzelf draait**: geen laptop nodig om
hem te starten. De build duurt 10–25 minuten (in de gratis wachtrij soms langer).
Als hij klaar is krijg je een link en een QR-code.

Op je telefoon:

1. Open de link (of scan de QR-code)
2. Download het `.apk`-bestand
3. Android vraagt om "installeren uit onbekende bron" toe te staan — dat moet,
   want de app staat nog niet in de Play Store
4. Installeren, openen

Een nieuwe versie testen? Zelfde commando opnieuw. Je hoeft de oude niet eerst
te verwijderen.

**Loopt de build vast?** De foutmelding staat volledig in de logs op de link die
EAS je geeft. Plak die in de chat — daar kan ik mee werken.

### Weg B — zelf bouwen met Android Studio

Alleen nodig als je snel wilt kunnen wijzigen en direct resultaat zien.

1. Zet **Ontwikkelaarsopties** en **USB-debugging** aan op je telefoon
   (Instellingen → Over de telefoon → 7× op "Buildnummer" tikken).
2. Sluit de telefoon met een kabel aan op de computer.
3. In de projectmap:

   ```sh
   npm install
   npx expo run:android
   ```

Dit duurt de eerste keer lang (10–20 minuten). Daarna is `npm start` genoeg.
Hiervoor moet Android Studio met de Android SDK 36 geïnstalleerd zijn en moet
`ANDROID_HOME` goed staan.

**Wat er automatisch wordt gecontroleerd** (draait op elke computer, geen
telefoon nodig):

```sh
npm test            # de rekenregels: budget, jaren, dagovergangen, de 8
npm run lint
npm run typecheck
python3 scripts/check-native.py
```

Die tests bewijzen dat de *logica* klopt. Ze bewijzen **niet** dat de app op je
telefoon werkt — daarvoor is de rest van dit document.

---

## Fase 0 — merkt hij dat je een app opent?

Dit is de belangrijkste test. Werkt dit niet, dan werkt niets.

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 0.1 | Doorloop de onboarding, geef alle rechten | Bij "Toestemmingen" staan alle vier op "Granted" |
| 0.2 | Kies Instagram (of TikTok) als app | Hij staat aangevinkt in de lijst |
| 0.3 | Ga naar het beginscherm en open Instagram | **Binnen 1 seconde** verschijnt de 8 over Instagram heen |
| 0.4 | Druk op "Do something else" | Je gaat naar je beginscherm, Instagram is dicht |
| 0.5 | Open Instagram opnieuw | De 8 komt weer, en het chipje bovenin zegt nu "2nd time today" |
| 0.6 | Wacht de 8 uit en druk op "Open anyway" | Instagram opent gewoon |
| 0.7 | Ga uit Instagram en open hem binnen 10 minuten weer | **Geen** pauze — dat is de rustperiode |
| 0.8 | Open een app die je *niet* gekozen hebt (bijv. je bank) | Nooit een pauze |
| 0.9 | Open je telefoon-app of je berichten | Nooit een pauze, ook niet als je ze zou aanvinken |

**De terugvalweg** (hoort ook bij fase 0):

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 0.10 | Zet de toegankelijkheidsdienst uit in Android-instellingen | Op "Today" verschijnt een amberkleurig kaartje: "Running on the backup detector" |
| 0.11 | Open Instagram | De pauze komt nog steeds, alleen 1–2 seconden later |
| 0.12 | Zet de dienst weer aan | Het kaartje verdwijnt, pauzes zijn weer direct |

**Test dit op minstens twee merken telefoons.** Samsung en Xiaomi zijn het
lastigst, omdat die achtergrondprocessen agressief uitzetten. Kijk bij
Instellingen → "Keep PauseLoop8 running" voor de stappen per merk.

---

## Fase 1 — de kern: de 8, de pauze, het budget

### De 8 zelf (dit is het merk — kijk hier streng naar)

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 1.1 | Kijk de hele pauze uit | De lijn tekent zichzelf in **precies 8 seconden**, gelijkmatig — niet versnellend of haperend |
| 1.2 | Volg het lichtbolletje | Het loopt op **constante snelheid**, ook door het kruispunt in het midden. Het mag daar niet "schieten" |
| 1.3 | Let op begin en eind | Het bolletje begint én eindigt op het kruispunt, en gaat **eerst linksboven** de bovenste lus in |
| 1.4 | Let op "In 4" / "Out 4" | Die wisselt precies halverwege, op 4 seconden — tegelijk met het bolletje dat door het midden gaat |
| 1.5 | Let op de gloed | Bovenste lus licht op rond 2 seconden, onderste rond 6 seconden |
| 1.6 | Kijk of het vloeiend is | 60 fps, geen schokken. Test dit op je *langzaamste* telefoon |
| 1.7 | "Open anyway" tijdens de eerste seconden | Die knop is **grijs** tot de 8 rond is. Daarna pas klikbaar |
| 1.8 | Druk op de terugknop van Android tijdens een pauze | Zelfde als "Do something else" — je kunt de 8 er dus niet mee wegklikken |

### Nachtvariant

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 1.9 | Zet je telefoonklok op 23:00 en open Instagram | Donkere achtergrond (#15122A), tekst "It's late. Breathe." |
| 1.10 | Kijk naar de knop | Er staat "Do something else" |
| 1.11 | Kijk naar het feitje | Het gaat over slaap |

### Minder beweging

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 1.12 | Zet Android → Toegankelijkheid → "Animaties verwijderen" aan | De 8 staat **helemaal getekend** stil, het bolletje rust in het midden, en er telt een getal af van 8 naar 0 |

### Budget

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 1.13 | Zet je budget op 30 minuten en scroll 25 minuten | Bij 24 min (80%) krijg je één melding |
| 1.14 | Scroll door tot over de 30 minuten | De ring op "Today" wordt amber (**nooit rood**) |
| 1.15 | Open daarna Instagram | De 8 loopt nu **twee keer** (16 s), met het chipje "2 loops · 16 s" |
| 1.16 | Kijk of er een vraag komt | Bij "Balanced" komt na het budget de vraag "Wat zoek je?" |

### Think first (AI)

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 1.17 | Open ChatGPT | Geen 8, maar de vraag "Can you do this without AI?" met vier keuzes |
| 1.18 | Kies "Yes, let me try first" | Een ring van 2 minuten met denkvragen |
| 1.19 | Druk op "I figured it out" | Je gaat naar je beginscherm; dit telt als "brain-first" |
| 1.20 | Druk in plaats daarvan op "Still stuck · open AI" | ChatGPT opent gewoon, zonder gezeur |

---

## Fase 2 — gewoontes: week, pad, nudges, rapport

Hiervoor moet je de app **echt twee weken gebruiken**. Niet doorklikken.

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 2.1 | Na een paar dagen: tab "Week" | De 7×4-kaart laat zien wanneer je grijpt. Klopt dat met je gevoel? |
| 2.2 | Scroll 20 minuten aaneengesloten | Eén nudge, in jouw eigen woorden ("Je 2 pagina's wachten nog") |
| 2.3 | Blijf doorscrollen | **Nooit** meer dan 3 nudges op een dag, en nooit tussen 23:00 en 08:00 |
| 2.4 | Lees een nudge goed | Voelt het als een uitnodiging, of als een standje? Als het tweede: zeg het, dan passen we de toon aan |
| 2.5 | Zondag 19:00 | Melding "Your week is ready" |
| 2.6 | Open het weekrapport | Secties met te weinig gegevens zeggen **"Not enough data yet"** in plaats van een verzonnen getal |
| 2.7 | Druk op "Share my week" | Alleen totalen. **Geen** appnamen, geen antwoorden |
| 2.8 | Na 14 dagen: tab "Path" | Je bent van "Start" naar "Practice" gegaan |
| 2.9 | Kijk bij "What the lab learned" | Pas als er genoeg pauzes zijn geweest staat er een conclusie. Daarvoor: niets |

---

## Fase 3 — de extra's

Elke module moet je apart aan en uit kunnen zetten bij Instellingen → Modules.

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 3.1 | Zet een module uit | Die doet meteen niets meer |
| 3.2 | Deep Pause: start 25 minuten | Een ring telt af; je gekozen apps geven een pauze |
| 3.3 | Deep Pause "unbreakable" aan | Je kunt de sessie **niet** vroegtijdig stoppen |
| 3.4 | Tijdens een Deep Pause: bel iemand | Bellen en berichten werken altijd |
| 3.5 | Hard block: zet "1 uur over budget" aan | Na een uur over je budget krijg je P6 in plaats van een pauze |
| 3.6 | Kijk naar de nood-ontgrendeling | 5 seconden vasthouden, 1× per dag. Daarna staat er dat hij morgen terugkomt |
| 3.7 | **Belangrijk:** zet het hard block weer uit | Er verschijnt "Your change starts on \<morgen\>" — uitzetten kan dus pas morgen |
| 3.8 | Zet het hard block strenger | Dat gaat wél meteen in |
| 3.9 | Feed block: zet Reels uit | Reels openen leidt naar een vriendelijk scherm; berichten en zoeken blijven werken |

---

## Fase 5 — toegankelijkheid en stabiliteit

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 5.1 | Zet TalkBack aan en doorloop de onboarding | Elke knop wordt voorgelezen; de 8 wordt beschreven als een lus om op te ademen |
| 5.2 | Zet het lettertype op de grootste stand | Niets valt weg of over elkaar heen |
| 5.3 | Gebruik de app 7 dagen normaal | Geen crashes |
| 5.4 | Kijk na 24 uur bij Instellingen → Batterij | PauseLoop8 gebruikt weinig. Loopt het op, meld het: dan is de terugvaldienst onnodig blijven draaien |
| 5.5 | Staat je telefoon op Nederlands, open de app | Alles is in het Nederlands, ook de meldingen en het weekrapport |
| 5.6 | Instellingen → Taal → English, daarna weer Nederlands | De app wisselt meteen van taal en je komt terug in Instellingen. Zie je ergens nog een Engelse tekst in de Nederlandse versie (of andersom), maak een screenshot en meld het |

---

## Wat je moet melden

Zeg het meteen als je dit ziet — dit zijn de dingen die niet mogen:

- De pauze komt **niet** of pas na meerdere seconden
- De 8 hapert, of het bolletje loopt ongelijkmatig
- Je kunt "Open anyway" **niet** bereiken (elke pauze moet te ontsnappen zijn)
- Een app die je niet gekozen hebt geeft een pauze
- Bellen of berichten worden geblokkeerd
- De app laat een getal zien dat je niet vertrouwt
- Een nudge voelt als een standje in plaats van een uitnodiging

En bij een crash: `adb logcat | grep PauseLoop8` en stuur de laatste regels mee.

---

## Wat nog niet gebouwd is

Zodat je niet gaat zoeken naar iets wat er niet is:

- **Your circle** (fase 4) — het scherm legt uit wat het zou delen, maar er is
  nog geen account en geen Supabase-project.
- **Abonnementen** (fase 6) — geen RevenueCat, geen paywall. Alles is nu open.
- Deep Pause-**roosters** (elke maandag 9–12) kun je nog niet zelf aanmaken;
  losse sessies wel.
- De website staat er wel (`cd website && npm run dev`), maar staat nog nergens
  online.

Dit is ook precies de volgorde waarin het afgemaakt moet worden.
