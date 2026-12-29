# Turtle Mode: een eigen app, voor jongeren

Voor Geoff. Alles van deze app staat op de branch `schildpad`. ScreenLimit staat op `main` en verandert hier niet door.

- 2026-12-28: "We gaan de app herbouwen met een andere naam en logo. Neem de foto als leidraad voor de nieuwe app. Het moet helemaal gamified
  zijn met ranking en speels zijn. Met een eigen turtle als 'schild' [...] de app moet de afspraken als basis nemen."
- 2026-12-29: "Ja doe alles, het mag gewoon een nieuwe app worden, ik denk dat deze versie meer op de jongeren gericht zal zijn. Dus ook de
  marketing, anders dan ScreenLimit."

Wat jij zelf moet doen (naam nakijken, domein, Play Console) staat in **`docs/TURTLE-STAPPEN.md`**. Hoe we hem laten zien staat in
**`docs/MARKETING.md`**, de winkelpagina in `store/` en de website in `site/`.

## Voor wie

**16 tot 25 jaar.** Scholieren, studenten en wie net werkt, die uren kwijt zijn aan TikTok, Instagram en YouTube.

- Jongeren van 15 tot 35 zitten 3,9 uur per dag op sociale media. Bijna twee derde vindt dat te veel, en 39% wilde dat het nooit was
  uitgevonden ([Emerce](https://www.emerce.nl/?p=6954819)). Ze willen dus wel, maar een app die streng doet of ze de les leest, werkt niet.
- Niet voor kinderen. Google keurt een winkelpagina af die kinderen aantrekt als de app niet voor kinderen is
  ([regels](https://support.google.com/googleplay/android-developer/answer/9867159?hl=en)). Beelden laten daarom studeren, werk, slapen en
  vrienden zien.
- Onder de 18 staat bij Premium: "Vraag het eerst aan je ouders."

## Hoe hij praat

De schildpad heet **Nitro**, tot jij hem anders noemt. "Dit is Nitro. Hij is niet snel." Traag, droog en trouw. Nooit boos, nooit streng.

| Moment | Wat hij zegt |
|---|---|
| Slogan | Traag wint. / Slow wins. |
| Alles dicht | Al je apps zijn dicht. Goede keuze. |
| Nacht | Je apps slapen al. Nu jij nog. |
| Een dag die misging | Gisteren won de haas. Kan iedereen gebeuren. |
| Race | 4e. Geen haast. |
| Pauze is om | Rond rustig af. Ik kom eraan. Langzaam. |

**Turtle mode** is de knop waarmee je alles even dichtzet (eerst "Schild omhoog"), en het is de zin die mensen moeten gaan zeggen: "Ik zit in
turtle mode."

## Het idee

Een schildpad bewaakt je apps. Zijn schild is het schild, en jij speelt het enige spel dat je wint door je telefoon weg te leggen.

1. **Jij maakt één afspraak**, voor al je apps samen.
2. **Je schildpad let erop.** Open je een app, dan gaat hij ervoor staan en halen jullie samen even adem.
3. **Loop je weg, dan win je schelpen.** Daarmee ren je elke week een race, stijg je in rang en krijgt hij nieuwe schilden.

## De naam

**Turtle Mode.** De naam zegt wat je doet: je telefoon in schildpadstand.
Nagekeken op 2026-12-28: geen app met die naam in Google Play, en turtlemode.app, getturtlemode.com en turtlemodeapp.com zijn vrij
(turtlemode.com is bezet). Een zoekopdracht op internet vond op 2026-12-29 ook geen app of merk met die naam, maar dat is geen bewijs.
**Nog niet nagekeken:** het merkenregister en de App Store. Het register laat geen automatische zoekopdrachten toe; Geoff kijkt zelf op
https://www.tmdn.org/tmview (naam intypen, klassen 9 en 42). Op de iPhone bestaan al een
[schildpad](https://apps.apple.com/us/app/id6740893646) en een [slak met "Shell Mode"](https://apps.apple.com/app/id6757734582).
Reservenamen: Turtlock en Turti.

De naam staat op één plek (`src/config/brand.ts`). Anders noemen: daar veranderen, en `tools/rename.py` voor de vertaalde teksten. De naam in
Google Play staat in `store/LISTING.md`.

## De afspraak

> Ik gebruik **mijn 3 apps** samen **60 minuten** per dag, hooguit **10 minuten** achter elkaar.

Dat heeft iedereen. Elk gekleurd woord is een knop. Met de **+** kies je regels die elk een eigen vraag beantwoorden, en met een tik haal je ze weer weg:

| Vraag | Regel |
|---|---|
| Welke app? | TikTok hooguit 20 minuten daarvan (of: blijft dicht) |
| Wanneer? | Dicht van 22:30 tot 07:00 (staat bij een nieuwe afspraak al aan) |
| Hoe vaak? | Hooguit 8 keer openen, alle apps samen |
| Hoe streng? | Op is op. Zonder deze regel: 5 minuten extra na een wachttijd die steeds langer wordt |
| En dan? | Dan ga ik lezen, wandelen of iets van jezelf |

- Een eigen limiet zit altijd **binnen** het totaal. Is het totaal op, dan is alles dicht.
- Strenger geldt meteen, ruimer pas de volgende dag. Een dag begint om 06:00.
- Alleen de tijd die je echt in een app zit telt. Ben je binnen een minuut terug, dan komt er geen nieuw schild.
- Los daarvan: **turtle mode** (alles even dicht), **vaste tijden** (Studeren op werkdagen van 9 tot 12) en **websites**.
- De noodknop staat op elk schild, één keer per dag voor alles samen. Niet op gok- en 18+ sites.

## Wat de schildpad laat zien

| Moment | Houding | Kleur |
|---|---|---|
| Je opent een app | Hij ademt met je mee, 8 tellen | Mint |
| Zoveel minuten achter elkaar om | Hij staat ervoor met zijn schild | Lime |
| Op voor vandaag | Hij kruipt in zijn schild, bordje "Dicht" | Goud |
| Nacht | Hij slaapt met een slaapmuts | Blauw |
| Turtle mode of een vaste tijd | Hij houdt de wacht | Blauw |
| Een app of site die altijd dicht blijft | Hij houdt de wacht, met een slot | Koraal |

Elke situatie heeft één vast beeld, dat nooit wisselt (Geoff, 2026-12-24).

## Het spel

Alles wordt geteld uit wat de telefoon toch al opschreef (`src/game/rules.ts`, met tests).

- **Schelpen.** Dag gelukt 50, halve dag 20, minuten over tot 30, weggelopen 5 (hooguit 6 keer per dag), turtle mode 1 per 2 minuten (tot
  anderhalf uur per dag), een opdracht 15, alle drie nog eens 15.
- **Dagen op rij.** Een gelukte dag telt erbij. Een halve dag laat de rij **wachten**, en breekt hem niet. Elke 7 dagen win je een reserveschild
  (hooguit 2) dat één slechte dag opvangt.
- **Drie opdrachten per dag**, die bij je afspraak passen.
- **De race**, van maandag tot en met zondag, tegen Hugo de haas, Wies de walvis en hun vrienden. De haas sprint op maandag en valt woensdag in
  slaap. Hij wordt elke week ongeveer zo snel als jij was, dus je loopt vooral tegen jezelf. Jij van vorige week doet ook mee, als geest.
- **Tien rangen**, van Ei tot Legende, elk met een nieuw schild voor je schildpad.
- **Twaalf prijzen**, in brons, zilver en goud.
- **'s Ochtends** vertelt hij hoe gisteren ging.

**Wat het spel bewust niet doet**

- Het pakt nooit iets af: schelpen en rangen blijven.
- Het beloont wegleggen, nooit de app openen. Je hoeft er niet voor terug te komen: alles telt vanzelf.
- Het verzint geen mensen. De anderen zijn dieren, en dat staat erbij.
- Er gaat niets van de telefoon af. Geen account, geen ranglijst op een server.

## Hoe het eruitziet

- **Overdag het strand, 's avonds de diepe zee.** Crème met mintgroene wolken, en donkerblauw met licht van ver boven. Het volgt de telefoon; bij
  Meer kies je zelf. Alle kleuren staan in `src/theme/colors.ts`, nooit in een scherm.
- **Letters:** Baloo 2 voor koppen en cijfers, Nunito voor de rest.
- **Knoppen staan omhoog** en gaan onder je duim naar beneden, met de donkere lijn van de schildpad eromheen.
- **Rood** staat alleen bij "je schild staat uit". Schermtijd is goudgeel, waarschuwingen zijn oranje.
- Met "Animaties verwijderen" aan staat alles stil.

## Schermen

Vandaag · Afspraak · Race · Week · Meer. Vanaf Week: het weekrapport (te delen als plaatje), Vandaag in cijfers, al je tijd terug.
De start: wie is hij, je laatste 7 dagen, hoeveel jaar dat is, zo speel je het, je apps, de afspraak, zijn schild vol maken (de twee
toestemmingen), de widget, en hem een naam geven.

## Gratis en Premium

Gratis is alles, voor één app. Premium is al je apps samen (prijzen zoals op 2026-12-25: € 6,99 per maand, € 39,99 per jaar met 30 dagen gratis,
€ 59,99 voor altijd). Het hele spel zit in allebei: niemand koopt schelpen, en betalen maakt je schildpad niet sneller.

## Nagekeken

- **550 tests** en honderden willekeurige dagen op een nagemaakte telefoon in de tests: het schild komt op tijd en de tijd klopt.
- **27 wandelingen** door de app (`tools/preview/walk.js`), van de start tot "Alles verwijderen", en **ruim 60 schermen op drie telefoonmaten** met de
  Android-knoppen (`tools/preview/fits.js`), in het Nederlands en Engels: geen knop zit erachter en geen tekst is afgekapt.
- **Nagemaakt Android 14:** start, schild, balkje naast de klok, het schild dat na 3 minuten vanzelf komt, weglopen met +5, de race, en de
  widget op het beginscherm. Gevonden en opgelost: 's nachts stonden de klok en de Android-knoppen donker op donker, met een witte waas onderaan;
  vette letters vielen terug op de letter van Android; en stoppen bij het tweede schild leverde geen schelpen op.
- Gevonden: één ontbrekend getal in een oude dag maakte overal "NaN" van. `wholeLog` in `src/lib/deal.ts` vult dat nu aan, en de wandelingen
  keuren elk scherm met een kapot getal af.
- **Nog niet:** een echte telefoon, en Android 15 of 16.

## Waar het staat

- `src/lib/deal.ts`: de regels van de afspraak. `src/deal/`: de zinnen, hun woorden en de vensters.
- `src/game/`: het spel. `rules.ts` rekent, `store.ts` bewaart, `words.ts` heeft de namen, `Track.tsx` tekent de race.
- `src/turtle/`: de schildpad en alle kleine tekeningen als vormen, met tien schilden (`skins.ts`). `<Turtle pose="guard" drain={0.4} />` laat
  zijn schild leeglopen.
- `src/widgets/`: de widgets, met dezelfde tekeningen. `ClockPill.kt`: het groene balkje naast de klok.
- `tools/turtle/`: maakt de tekeningen (`build_poses.py`, `build_things.py`), de iconen (`icons.py`) en de letters voor de widget (`fonts.py`).
- `tools/preview/`: elk scherm in een browser bekijken (`README.md`). `&look=dark` voor de avond, `&news=1` voor de ochtend.

## Los van ScreenLimit

- **Eigen app-id:** `app.turtlemode` (testapp: `app.turtlemode.test`). Ze kunnen naast elkaar op één telefoon staan.
- **Weggehaald**, omdat deze app het niet nodig heeft: accounts, vrienden uitnodigen, studentenprijs, de handleiding, overstappen van een oude
  versie, Duits en Frans, en alles van de website en winkelpagina van ScreenLimit.
- **Eigen teksten, beelden en slogan.** Google staat niet toe dat één maker apps uitbrengt die te veel op elkaar lijken
  ([regels](https://support.google.com/googleplay/android-developer/answer/9899034?hl=en)).
- **Eigen privacytekst en voorwaarden** (`src/data/legal.json`), in de app en op de website dezelfde.
- Vóór de echte versie gaan de testknoppen eruit (`src/simple/`, `src/deal/TestCard.tsx`).

## Later

- **Racen tegen echte vrienden**, met een code. Daarvoor gaat er voor het eerst iets van de telefoon af: een bijnaam en je schelpen van deze week,
  nooit je apps of je schermtijd. Dat vraagt een server en een regel in de privacytekst, dus eerst een ja van Geoff.
