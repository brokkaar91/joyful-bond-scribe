# Eén afspraak per app (proef)

Voor Geoff. Alleen op de branch `afspraak` en in de testapp. De echte app en de vorige testversie (`docs/EENVOUDIG.md`)
blijven zoals ze zijn. Gekozen op 2026-12-25: "Bouw één afspraak per app als testapp".

## Het idee

Eén zin per app neemt de plek in van pauze, App limit, Scroll limit, App block en Op slot:

> Ik open Instagram **3 keer** per dag, **10 minuten** per keer, niet na **22:30**. En **op is op**.

Elk woord is een knop. Het schild laat steeds de zin zien, met het woord verlicht dat op dat moment geldt.

| Moment | Schild | Woord |
|---|---|---|
| Je opent de app | paars, "Keer 2 van 3" | 3 keer |
| Je minuten zijn om | groen, "Je 10 minuten zijn om" | 10 minuten |
| Het is laat | blauw met maan, "Na 22:30 is het dicht" | 22:30 |
| Je keren zijn op | paars met slot, "Op is op" | op is op |
| Nu even niet, Vandaag niet meer | blauw | geen: dat koos je los van de zin |

## De regels

- **Een keer** begint met "Gebruik keer 2" en is kloktijd. In die minuten ga je vrij in en uit de app. Kijken naar het
  schild en iets anders doen kost niets.
- **Een dag** begint om 06:00, niet om middernacht. De nacht duurt van het gekozen uur tot 07:00 en gaat vóór een keer die nog loopt.
- **Strenger geldt meteen.** Meer ruimte geldt vanaf morgen als op is op aan staat en je die dag al een keer gebruikte, of het al laat is.
  Ook een app van de lijst halen wacht dan tot morgen. Mag er 1 bij, dan verandert alles meteen.
- **0 keer** is altijd dicht, **zo vaak ik wil** vraagt het wel elke keer. Na de laatste keer mag er (zonder op is op) één bij, na 30 seconden.
- **Noodgeval** blijft: 1 keer per dag, 10 minuten, op elk schild, en het kost geen keer.
- **Nu even niet** sluit alles 15 minuten tot 2 uur. Je keren blijven staan. Op slot zetten kan, daarna stopt het vanzelf.
- **De eerste zin** is al ingevuld op ongeveer de helft van nu. Wie van de vorige versie komt, krijgt een zin die lijkt op zijn App limit en Bedtijd.
- **Gratis** is één app, met alles erin. Websites en de gok- en pornosites werken zoals ze waren.
- In deze vorm bestaan niet: de losse limieten, het seintje bij 80%, vaste tijden, het tabblad Regels en de oude handleiding.

## Vergelijken in de testapp

Instellingen, bovenaan: **Test: één afspraak per app**. Uit is de vorige testversie, met alles wat daar was ingesteld. Eén app met een schakelaar
en geen tweede app: twee apps geven dubbele pauzes en vragen alle toestemmingen opnieuw. Daar staan ook "alle schilden bekijken" en "een nieuwe dag".

Testapp 13 is gemaakt van commit 0a37186 (2026-12-25), over testapp 12 heen te installeren.

## Waar het staat

- `src/lib/deal.ts`: alle regels, zonder telefoon te testen (`deal.test.ts`).
- `src/store/deal.ts`, `src/services/deal.ts`, `src/services/dealMode.ts`: bewaren, een keer starten, wisselen van vorm.
- `src/services/foregroundWatcher.ts`: de delen met "Agreement". Getest met de nagespeelde telefoon (`phone.test.ts`, "one agreement per app").
- `src/deal/` en `src/app/deal.tsx`, `src/app/pause/deal.tsx`, `src/app/how.tsx`, `src/app/onboarding/deal.tsx`: de schermen.
- `src/lib/timeLeft.ts` (`Turns`) en `src/widgets/TimeLeftWidget.tsx`: de widget telt keren.
- `DEAL_DEFAULT` in `src/config/trial.ts`: alleen de testapp begint ermee.

## Nog te beslissen

- Een berichtje lezen kost ook een keer. Is dat te streng?
- Een seintje één minuut voor het einde van een keer?
- Wint deze vorm, dan volgen Duits en Frans, de handleiding, de website, de winkelteksten en de geplande taken.
