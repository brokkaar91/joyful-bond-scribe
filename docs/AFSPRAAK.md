# Eén versie: de afspraak per app is de kern (proef)

Verder gebouwd in `docs/TURTLE.md`. Voor Geoff. Alleen op de branch `afspraak` en in de testapp; de echte app op `main` is niet veranderd.
2026-12-25: "Breng de 2 test versies samen in 1 versie waar de laatste versie de binnenkant kern van de app word".
De vorige testversie (`docs/EENVOUDIG.md`, branch `eenvoudig`) blijft als reservekopie staan.

## Het idee

Eén zin per app:

> Ik gebruik Instagram **30 minuten** per dag, hooguit **10** achter elkaar.

Die twee regels heeft iedereen. Met een **+** zet je er regels bij, met een kruisje gaan ze weer weg:

> niet na **22:30** · niet voor **09:00** · hooguit **5 keer** · het schild **duurt steeds langer** · en **op is op** · dan ga ik **lezen**

Een nieuwe zin begint met "niet na 22:30" erbij; de andere staan uit. Elk woord is een knop. Het schild laat steeds de zin zien, met het woord
verlicht dat op dat moment geldt.

| Moment | Schild | Woord |
|---|---|---|
| Je opent de app | paars, "Nog 18 minuten vandaag" | 30 minuten |
| Je bent er zo lang in als je afsprak | groen, "10 minuten achter elkaar" | 10 |
| Je minuten zijn op | groen, "Je 30 minuten zijn op": toch nog 5, na even wachten | 30 minuten |
| Op, met "op is op" erbij | het bordje "Gesloten, tot 06:00" | op is op |
| Zo vaak geopend als je afsprak | groen of het bordje, net zo | 5 keer |
| Het is laat, of nog vroeg | blauw met maan, "Na 22:30 is het dicht" | 22:30 of 09:00 |
| Een vaste tijd | blauw, met de naam ervan: "Studeren" | de zin van die vaste tijd |
| Schild omhoog | blauw | geen: dat koos je los van de zin |
| Vandaag niet meer | een blauw bordje "Gesloten" | geen |

## Wat waar bleef

| In de vorige testversie | In deze versie |
|---|---|
| Pauze bij het openen | Het paarse schild |
| App limit (minuten per dag) | "30 minuten per dag" |
| Scroll limit | "hooguit 10 achter elkaar": het groene schild |
| Bedtijd | "niet na 22:30" in de zin van elke app |
| Andere blokken | **Vaste tijden**: ook een zin, met dagen, uren, apps en een slot |
| Focus | **Schild omhoog**: 15 minuten tot 2 uur, met een slot als je wilt |
| Op slot | "op is op", of het slot op een vaste tijd of Schild omhoog |
| Seintje bij 80% | "Nog 1 minuut", vlak voordat het schild terugkomt |
| Tabblad Regels | Weg: tik op Vandaag op een app |
| Handleiding in de app | Eén pagina: "Zo werkt ScreenLimit" |
| Websites, gok- en pornosites, widget, lampje, prijzen, gratis voor één app | Zoals het was |

## De regels

- **Alleen tijd in de app telt.** Ga je eruit, komt er een schild overheen of gaat je scherm uit, dan staat de teller stil. Vroeg stoppen kost
  dus nooit iets.
- **Het schild vraagt het bij elke opening**, en weer als je er zo lang achter elkaar in zit als je afsprak. Ben je binnen een minuut terug, dan
  is het hetzelfde bezoek: geen schild, en "achter elkaar" loopt door. In- en uitgaan levert dus niets op.
- **Op is op is een keuze.** Zonder die regel zijn er steeds 5 minuten extra, na 30 tellen wachten; de volgende keer die dag 1, 2 en dan 4 minuten.
- **Een telefoon die slaapt maakt je dag nooit op.** Een bezoek telt nooit langer dan "achter elkaar", want dan had het schild er moeten zijn. Sloot
  Android ScreenLimit halverwege, dan zegt het logboek van Android hoelang het echt was (`settleVisit`). Houdt een telefoon de wekker tegen om
  batterij te sparen, dan komt het schild bij de eerste tik in de app (`timerMissed`).
- **Nog 1 minuut:** een melding zonder geluid, een minuut voordat het schild terugkomt. Uit te zetten bij Instellingen.
- **Een dag** begint om 06:00, niet om middernacht. De nacht duurt van het gekozen uur tot 07:00, en begint ook halverwege een bezoek.
- **Een vaste tijd** gaat overal vóór, behalve vóór de noodknop. Je minuten blijven staan. Zonder slot kun je je apps op het schild en op
  Vandaag weer openen; dat geldt tot die keer voorbij is, de volgende dag is hij er gewoon weer. Op slot kan er niets meer aan veranderen tot hij stopt.
- **"Nog over vandaag"** telt wat je vandaag echt nog kunt gebruiken. Een app die dicht is tot morgen telt niet mee, een app in een vaste tijd wel.
- **Strenger geldt meteen.** Meer ruimte geldt vanaf morgen als je de app vandaag al opende, of als het al laat of nog vroeg is. Een app van de lijst
  halen wacht alleen bij "op is op", of zolang er een slot loopt.
- **0 minuten** is altijd dicht. **Zo lang ik wil** kan ook: dan vraagt het schild het wel elke keer.
- **Noodgeval** blijft: 1 keer per dag, 10 minuten, op elk schild. Die minuten tellen niet mee.
- **Wie van testapp 13 tot 18 komt:** 3 keer 10 minuten wordt 30 minuten per dag, hooguit 10 achter elkaar (`src/lib/dealOld.ts`). "Op is op" stond
  daar altijd aan, dus niemand koos het; het gaat uit.
- **De eerste zin** is al ingevuld op ongeveer de helft van nu. Wie van de vorige versie komt, krijgt één keer een zin die lijkt op zijn
  App limit, Scroll limit en Bedtijd; zijn andere blokken worden vaste tijden (`src/services/settleIn.ts`).
- **Gratis** is één app, met alles erin.
- **ScreenLimit meet niet meer hoever je scrolt.** Dat was voor de Scroll limit. De toegankelijkheidsdienst vraagt er niet meer om,
  het dimmen van het scherm is weg, en wat er geteld was wordt gewist. In de uitleg vóór die toestemming staat het dus ook niet meer.

## Rijker: wat er op 2026-12-27 bij kwam

- **De klok loopt mee.** Zolang je in een app bent, staat naast de klok van je telefoon een groen balkje met je schild en de tijd die je
  nog hebt: "7:42", en dat loopt per seconde af. In de laatste minuut is het oranje, net als op Vandaag en de widget. Android laat een app
  de kleur van zijn eigen blokje niet kiezen, dus de toegankelijkheidsdienst tekent het zelf over de statusbalk (`ClockPill.kt`). Daar is
  geen extra toestemming voor nodig, elke telefoon krijgt hetzelfde balkje, en een tik gaat er dwars doorheen. Om ernaast te staan kijkt de
  dienst waar de klok staat: alleen in de statusbalk, en alleen zolang je in een van je apps zit. Is de klok uit beeld (een film op volledig
  scherm, de meldingen naar beneden, een bericht dat binnenvalt), dan is het balkje dat ook. Staat de klok rechts, dan komt het balkje
  links. Zonder de dienst (de tragere reserve), of op een telefoon waar geen klok te vinden is, staat er een getal als melding, zoals in
  testapp 16 (`TurnClock.kt`). Uit te zetten bij Instellingen.
- **Meldingen op het juiste moment** (`src/lib/askNotifications.ts`). Niet bij de start, want dan weet niemand waarvoor, en niet op Vandaag,
  want daar gebeurde net niets. Wel op het schild dat terugkomt als je tijd om is: "Volgende keer een seintje?" Eén tik op "Ja, graag", en
  dan het venster van Android zelf. Hooguit op drie schilden, en na een antwoord nooit meer. Nog één moment: als je je schild net weer hebt
  aangezet, want ook daar had een seintje geholpen (`health.tsx`).
- **Het bordje "Gesloten"** (`ClosedSign.tsx`) hangt er als er voor vandaag niets meer over is: je minuten of je keren zijn op met "op is op", of "Vandaag niet
  meer". Ook op Vandaag. De avond en een vaste tijd houden hun schild, want die gaan vanzelf weer open.
- **"Dan ga ik…"** (`src/lib/instead.ts`) is één lijst voor al je apps, aan te vinken achter het laatste woord van de zin. Je schild laat
  er **één** zien: een die bij het uur past en die je het langst niet zag, met elke keer een ander klein begin ("Drie bladzijden is
  genoeg"). Eén tik op de pijltjes geeft altijd een ander idee. Eén en niet alle: met drie plannen tegelijk
  [hielp het niet meer](https://www.bps.org.uk/research-digest/less-more-when-it-comes-beating-bad-habits). Bij een vaste tijd staat er
  gewoon "Iets anders doen": die is zelf al een plan.
- **Je maand in schildjes** (`src/lib/month.ts`, bij Inzichten): vol is gelukt, half is een dag met de noodknop of extra minuten, leeg is een
  dag waarop Android veel meer mat dan je afsprak, want dan stond je schild uit. De eerste dag telt niet mee. Er is geen reeks die kan breken.
- **Elke zondag één vraag** (`src/lib/checkIn.ts`, op Vandaag en bij Inzichten, ook maandag nog). Was minder genoeg op alle dagen op één
  na, dan stelt hij er minder voor; werd het op drie dagen meer, dan juist wat meer, of "op is op" als het de extra minuten waren; anders of het zo goed is. Eén app per
  keer, vanaf vijf dagen. Een ja geldt vanaf morgen, een nee wordt vier weken met rust gelaten.
- **Zien zonder te wachten:** Instellingen → "Test: vijf weken later" laat je maand en de vraag zien met verzonnen dagen. Er wordt niets bewaard.

## Gekozen en open (2026-12-27)

Gekozen: **minuten in plaats van keren** ("Zit te denken om keren eruit te halen want in principe is tijd genoeg toch"), **regels met een +**, **op is op
als regel**, en **Schild omhoog** voor "Nu even niet" ("Oke bouw dit maar"). De naam staat op één plek per taal en is makkelijk te veranderen.

Nog open:

1. **Eén totaal voor meerdere apps samen.** Geoff: "is het niet handiger dat er een totale screentime is waar bepaalde apps inzitten". Advies: ja, als de
   gewone vorm voor wie meer dan één app heeft: "Ik gebruik Instagram, TikTok en YouTube samen 60 minuten per dag, hooguit 10 achter elkaar". Eén getal in
   plaats van drie. Het zwakke punt is dat één app alles opmaakt; daarvoor een plusregel: "TikTok hooguit 20 daarvan". Opal doet het ook
   [samen](https://www.opal.so/help/what-are-app-limits-in-opal), Android alleen [per app](https://support.google.com/android/answer/9346420). Dat mensen
   van de ene app naar de andere vluchten valt trouwens mee ([Stanford, 2019](https://hci.stanford.edu/publications/2019/conservation/conservation-chi2019.pdf)):
   het is dus om de eenvoud, niet om een gat te dichten. Voor de gratis versie verandert er niets, dat is één app.
2. **Uit de echte app.** Advies om mee te nemen: zelf kiezen hoelang (ook tot morgenochtend), elke app op een vaste tijd, hoeveel je nog slaapt, een korte
   handleiding, Duits en Frans. Weglaten: seintjes instellen, dagbalk, lange scrolsessies, scherm donkerder.
3. **Plusregels voor later:** weekend anders, elke week minder. De app stelt er hooguit één tegelijk voor.

De keuzepagina (https://claude.ai/artifact/QHAiWoAJDhbv8pgdNZ8rpo) bewaart wat Geoff aantikt in `keuzes/lijst`.

## Testen

- **Testapp 19** (2026-12-27, commit 54f00f4): minuten in plaats van keren, regels met een +, op is op als regel, en Schild omhoog. Over testapp 18
  heen te installeren: 3 keer 10 minuten wordt vanzelf 30 minuten per dag, hooguit 10 achter elkaar. Snel proberen: zet een app op 10 minuten per dag,
  hooguit 5 achter elkaar.
  Op het echte Android 14 in de emulator nageteld: op het beginscherm en met het scherm 100 tellen uit kwam er niets bij, na 180,0 s kwam het groene schild,
  en toen Android ScreenLimit halverwege afsloot, kwam het op tijd terug met 182 s. Bekend: een filmpje dat klein doorspeelt (beeld in beeld) telt niet mee.
- **Testapp 18** (2026-12-27, commit 0c32af1): de widget is half zo hoog en past bij de afspraken. Eén rij: het schild dat leegloopt, je apps met wat je
  nog hebt, en een blauwe knop die alles een half uur sluit. Zijn je apps dicht, dan zie je tot hoe laat. Wie hem hoger maakt, kiest ook 15 of 60 minuten of 2 uur, en ziet de naam ScreenLimit weer bovenin.
- **Testapp 17** (2026-12-27, commit 78b2c6a), over testapp 16 heen te installeren. Bovenaan Instellingen: alle schilden bekijken, een nieuwe dag,
  vijf weken later (de maand en de zondagvraag), gratis versie. De vraag om meldingen zie je bij "Je minuten zijn om, de eerste keer"; echt komt hij
  alleen als meldingen voor ScreenLimit Test in Android uit staan.
- `npm test`: de regels en de nagespeelde telefoon (`phone.test.ts`).
- `tools/preview/walk.js`: loopt in een browser door de hele app. Het opent apps, wacht, tikt op het schild en leest wat er staat, met de echte
  detectie, regels en schermen achter elkaar: `python3 tools/preview/build.py`, daarna `node tools/preview/walk.js "$PREVIEW_DIR/dist"`.
- `tools/preview/widgets.js`: tekent de widgets in elke stand, taal en maat. Verandert de widget, draai hem dan met `assets` erachter: dat maakt
  ook het plaatje dat Android laat zien bij het neerzetten.
- `tools/preview/fits.js`: opent elk scherm op drie telefoonmaten, met de klok bovenin en de drie knoppen van Android onderin, en zegt waar de
  hoofdknop uit beeld valt. Een browser heeft die knoppen niet, dus gewone plaatjes laten dit nooit zien.
- `phone.test.ts` speelt ook dagen na die niemand bedacht: `RANDOM_FROM=1 RANDOM_DAYS=200 npx jest src/lib/__tests__/phone.test.ts -t "whole days"`. Het telt
  zelf mee hoelang iemand in een app zat, en vergelijkt dat met wat ScreenLimit telde. Android sluit ScreenLimit daarbij ook midden in een bezoek af.
- **Echt Android 14 zonder telefoon** (2026-12-27): de emulator draait hier volledig in software, dus traag, maar het is echt Android. Bouwen met
  `SCREENLIMIT_ARCHS=x86_64 bash scripts/build-local.sh --proef <bestand>`, starten met `ANDROID_I_WANT_MY_TCG=yes emulator … -accel off`. Bezig met
  `uiautomator` valt de toegankelijkheidsdienst steeds even weg; dat komt door het gereedschap, niet door de app. Zet na het opstarten
  meteen `adb root` en `setprop ro.hw_timeout_multiplier 30`, en start `zygote` opnieuw: anders sluit de waakhond van Android het
  systeem steeds af omdat het zo traag is. Met Android 16 komt het zonder dat nooit klaar met opstarten.
  Android 16 blijft in software te traag voor de hele app. Het groene balkje is er bekeken met een klein proefappje dat alleen `ClockPill.kt` draait:
  het staat goed naast de klok, ook in een lage statusbalk, en gaat weg als de meldingen naar beneden komen. Op Android 14 is alles bekeken in de app
  zelf: aftellen, oranje, het beginscherm, een film op volledig scherm, een gedraaide telefoon, het seintje dat binnenvalt, en de vraag om meldingen
  met het venster van Android. **Op een Samsung is het nog niet gezien.** Staat het balkje daar niet goed, dan heet de klok er waarschijnlijk anders.

## Gevonden op het echte Android (2026-12-27), en gemaakt

Wat geen browser en geen test liet zien. Een deel zit ook in de echte app op `main`, en gaat mee als deze versie de echte wordt.

- **Startschermen:** de hoofdknop viel op kleinere telefoons half achter de drie knoppen van Android, en "Niet nu" helemaal.
- **Vals alarm:** na een update of herstart verbindt Android de dienst een paar tellen later dan de app opengaat. Het lampje keek één keer
  en bleef rood. Het krijgt nu bericht van de dienst zelf, en wacht vijf tellen voor het slecht nieuws gelooft (`src/store/permissions.ts`).
- **Na een herstart:** een app die al open stond voordat de dienst er was, meldde zich nooit. De dienst kijkt nu één keer wat er open staat.
- **Een bezoek dat nog liep bij een herstart**, of waarin Android ScreenLimit had afgesloten: het einde kwam niet meer. Nu wel, zonder JavaScript
  (`ForegroundBus.showWithoutListener`, `publishStillInFront`).
- **Trage start:** ScreenLimit kwam naar voren met Vandaag in plaats van het schild, omdat het maar een minuut onthield welke app openging.
  Testapp 15 onthoudt het drie minuten; daarna is er `holdPendingPause` bij gekomen. Geprobeerd op Android 14 terwijl de app nog laadde: het
  schild kwam, na ruim een minuut op die trage telefoon.
- **Drie tellen indrukken** telde tikken in plaats van tijd; op een trage telefoon duurde dat tien tellen.
- **Afgesneden letters** waar de letter groter was gemaakt en de regel niet. `textRoom.test.ts` let daar nu op.
- **Widget:** het logo miste zijn paarse rand (AndroidSVG geeft een rand met verloop de doorzichtigheid van de binnenkant), en het plaatje
  dat Android laat zien bij het neerzetten was nog het oude.
- **Labels op een knop** krijgen op een telefoon niet meer ruimte dan de knop: "1 month free" werd "1 mo…".
- **De minuten naast de klok bleven op 5 staan.** Android bundelt meldingen van dezelfde app, en zo'n bundel houdt het icoon van de
  eerste. Elke melding heeft nu een eigen groep (`TurnClock.kt`, `ForegroundPollService.kt`).
- **Android start soms zonder zijn eigen onderdelen** in de emulator, en blijft dan opnieuw opstarten (`MediaStore` niet gevonden). Dat is de emulator,
  niet de app: starten met `-wipe-data` helpt.
- **De kleur achter een langer woord** ("lezen", dan "wandelen") stopte halverwege. `ButtonFill` tekent nu opnieuw als de maat verandert.
- **Na het typen** bleef er onderin een lege strook staan, met de knop erboven zwevend (React Native telt de balken van de telefoon mee
  als het toetsenbord weggaat). `KeyboardRoom` maakt nu alleen plaats zolang het toetsenbord er is. Wat getypt was en niet op de plus
  getikt, ging bij het opslaan verloren; nu telt het mee.
- **Tekst schoof door de klok** bij Inzichten, Instellingen en Premium. De schermen beginnen nu onder de balk.
- **Een flits van Vandaag** voor het schild, als Android ScreenLimit eerst moest starten. `_layout.tsx` houdt dat scherm nu even dicht.
- **Android waarschuwt streng** bij de toegankelijkheidsschakelaar ("full control"). De uitleg bereidt mensen daar nu op voor.

## Waar het staat

- `src/lib/deal.ts` en `src/lib/plan.ts`: alle regels, zonder telefoon te testen.
- `src/services/deal.ts`, `plans.ts`, `focus.ts`, `doneForToday.ts`, `emergency.ts`, `locks.ts`: bewaren en uitvoeren.
- `src/services/foregroundWatcher.ts`: één weg van "app geopend" naar "schild of niet".
- `src/deal/`: de zinnen en hun woorden. Schermen: `src/app/(tabs)/today.tsx`, `deal.tsx`, `plans.tsx`, `plan.tsx`, `pause/deal.tsx`, `how.tsx`.
- `src/lib/timeLeft.ts` en `src/widgets/TimeLeftWidget.tsx`: de widget laat minuten zien, ook als ScreenLimit niet draait. Vanaf 132 dp hoog krijgt hij een tweede rij.

## Als deze versie de echte app wordt

1. Duits en Frans schrijven (ruim 400 teksten; de testapp laat daar nu Engels zien).
2. Handleiding (`src/data/manual.json`, die de website gebruikt), website met plaatjes (`tools/preview/site-shots.js` gebruikt nog de oude schermen),
   winkelteksten en -beelden, `CLAUDE.md`, `TESTING.md` en de geplande taken. In de privacytekst van de website komt erbij dat de
   toegankelijkheidsdienst kijkt waar de klok staat, om je tijd ernaast te zetten.
3. Play Console: de tekst bij de toegankelijkheidsverklaring en de video (er staat nu "hoever je scrolt" en "Scroll limit" in). Nieuw om te
   noemen: de dienst zet je tijd naast de klok, en kijkt daarvoor waar de klok staat in de statusbalk. Er wordt niets van bewaard.
4. Testknoppen eruit (`src/simple/`, `src/deal/TestCard.tsx`, `src/deal/NewHere.tsx`).
5. **Fout in de echte app die hier al gemaakt is:** meldingen komen in een verkeerd Android-kanaal, omdat `channelId` op de inhoud stond in
   plaats van op de trigger. Ook alleen hier gemaakt: de grote knoppen met een te smalle kleur, de hoofdknop die op kleinere telefoons half achter
   de knoppen van Android viel (`OnboardingStep.tsx`, `welcome.tsx`), en vellen die de strook onder de klok niet donker maakten.
