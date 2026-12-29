# Turtle Mode: de app opnieuw, als spel met een schildpad (proef)

Voor Geoff. Alleen op de branch `schildpad` en in de testapp; de echte app op `main` en de website zijn niet veranderd.
2026-12-28: "We gaan de app herbouwen met een andere naam en logo. Neem de foto als leidraad voor de nieuwe app. Het moet helemaal gamified
zijn met ranking en speels zijn. Met een eigen turtle als 'schild' [...] de app moet de afspraken als basis nemen. Maak de hele app zo."
De versie hiervoor (`docs/AFSPRAAK.md`, branch `afspraak`) blijft als reservekopie staan.

## Het idee

Een schildpad bewaakt je apps. Zijn schild is het schild, en jij speelt het enige spel dat je wint door je telefoon weg te leggen.

1. **Jij maakt één afspraak**, voor al je apps samen.
2. **Je schildpad let erop.** Open je een app, dan gaat hij ervoor staan en halen jullie samen even adem.
3. **Loop je weg, dan win je schelpen.** Daarmee ren je elke week een race, stijg je in rang en krijgt hij nieuwe schilden.

## De naam

**Turtle Mode**, in de winkel "Turtle Mode: Screen Time Guard" (precies 30 tekens). De naam zegt wat je doet: je telefoon in schildpadstand.
Nagekeken op 2026-12-28: geen app met die naam in Google Play, en turtlemode.app, getturtlemode.com en turtlemodeapp.com zijn vrij
(turtlemode.com is bezet). Een zoekopdracht op internet vond op 2026-12-29 ook geen app of merk met die naam, maar dat is geen bewijs.
**Nog niet nagekeken:** het merkenregister en de App Store. Het register laat geen automatische zoekopdrachten toe; Geoff kijkt zelf op
https://www.tmdn.org/tmview (naam intypen, klassen 9 en 42). Op de iPhone bestaan al een
[schildpad](https://apps.apple.com/us/app/id6740893646) en een [slak met "Shell Mode"](https://apps.apple.com/app/id6757734582).
Reservenamen: Turtlock en Turti.

De naam staat op één plek (`src/config/brand.ts`). Anders noemen: daar veranderen, en `tools/rename.py` voor de vertaalde teksten.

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
- Los daarvan: **Schild omhoog** (alles even dicht), **vaste tijden** (Studeren op werkdagen van 9 tot 12) en **websites**.
- De noodknop staat op elk schild, één keer per dag voor alles samen. Niet op gok- en pornosites.
- Wie een oudere versie had, houdt zijn apps, minuten en oude dagen (`src/services/settleIn.ts`).

## Wat de schildpad laat zien

| Moment | Houding | Kleur |
|---|---|---|
| Je opent een app | Hij ademt met je mee, 8 tellen | Mint |
| Zoveel minuten achter elkaar om | Hij staat ervoor met zijn schild | Lime |
| Op voor vandaag | Hij kruipt in zijn schild, bordje "Dicht" | Goud |
| Nacht | Hij slaapt met een slaapmuts | Blauw |
| Schild omhoog of een vaste tijd | Hij houdt de wacht | Blauw |
| Een app of site die altijd dicht blijft | Hij houdt de wacht, met een slot | Koraal |

Elke situatie heeft één vast beeld, dat nooit wisselt (Geoff, 2026-12-24).

## Het spel

Alles wordt geteld uit wat de telefoon toch al opschreef (`src/game/rules.ts`, met tests).

- **Schelpen.** Dag gelukt 50, halve dag 20, minuten over tot 30, weggelopen 5 (hooguit 6 keer per dag), schild omhoog 1 per 2 minuten (tot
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

- **593 tests** en honderden willekeurige dagen op een nagemaakte telefoon in de tests: het schild komt op tijd en de tijd klopt.
- **29 wandelingen** door de app (`tools/preview/walk.js`), van de start tot "Alles verwijderen", en **ruim 60 schermen op drie telefoonmaten** met de
  Android-knoppen (`tools/preview/fits.js`), in het Nederlands en Engels: geen knop zit erachter en geen tekst is afgekapt.
- **Nagemaakt Android 14:** start, schild, balkje naast de klok, het schild dat na 3 minuten vanzelf komt, weglopen met +5, de race, en de
  widget op het beginscherm. Gevonden en opgelost: 's nachts stonden de klok en de Android-knoppen donker op donker, met een witte waas onderaan;
  vette letters vielen terug op de letter van Android; en stoppen bij het tweede schild leverde geen schelpen op.
- **Over testapp 19 heen geïnstalleerd**, op datzelfde Android: het schild blijft aan, de losse afspraken worden er één, en de oude widget op het
  beginscherm verandert vanzelf in die van de schildpad. Het spel begint die dag op nul. Gevonden: één ontbrekend getal in een oude dag maakte
  overal "NaN" van. `wholeLog` in `src/lib/deal.ts` vult dat nu aan, en de wandelingen keuren elk scherm met een kapot getal af.
- **Nog niet:** een echte telefoon, en Android 15 of 16.

## Waar het staat

- `src/lib/deal.ts`: de regels van de afspraak. `src/deal/`: de zinnen, hun woorden en de vensters.
- `src/game/`: het spel. `rules.ts` rekent, `store.ts` bewaart, `words.ts` heeft de namen, `Track.tsx` tekent de race.
- `src/turtle/`: de schildpad en alle kleine tekeningen als vormen, met tien schilden (`skins.ts`). `<Turtle pose="guard" drain={0.4} />` laat
  zijn schild leeglopen.
- `src/widgets/`: de widgets, met dezelfde tekeningen. `ClockPill.kt`: het groene balkje naast de klok.
- `tools/turtle/`: maakt de tekeningen (`build_poses.py`, `build_things.py`), de iconen (`icons.py`) en de letters voor de widget (`fonts.py`).
- `tools/preview/`: elk scherm in een browser bekijken (`README.md`). `&look=dark` voor de avond, `&news=1` voor de ochtend, `&old=1` voor
  iemand die overstapt.

## Als dit de echte app wordt

1. **De naam eerst laten nakijken** in het merkenregister (EUIPO en BOIP), en dan het domein kopen.
2. Duits en Frans schrijven (nu Engels waar een tekst nieuw is), en de handleiding.
3. Website, winkelteksten en -beelden, e-mails, sociale accounts en geplande taken op de nieuwe naam en stijl.
4. **Google Play:** de pakketnaam `com.getscreenlimit.app` kan blijven; alleen naam, icoon en beelden veranderen. In de verklaring over
   toegankelijkheid moet de nieuwe naam staan, en de video moet opnieuw.
5. De testknoppen eruit (`src/simple/`, `src/deal/TestCard.tsx`, `src/deal/NewHere.tsx`).

## Later

- **Racen tegen echte vrienden**, met een code. Daarvoor gaat er voor het eerst iets van de telefoon af: een bijnaam en je schelpen van deze week,
  nooit je apps of je schermtijd. Dat vraagt een server en een regel in de privacytekst, dus eerst een ja van Geoff.
