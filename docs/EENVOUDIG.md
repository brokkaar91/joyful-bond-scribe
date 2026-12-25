# Branch `eenvoudig`: the simpler app, to try

Started 2026-12-25 from `main`. Geoff finds the app still too technical and Today too full, and wants to
try the ideas on his phone without touching the real app. **Never merge or push this to `main` without his yes.**
The older trial (branch `proef`) stays as it is; only its separate test app was taken over.

## What is different
- **Today**: how much time is left (with the apps), one Focus button, what comes next. Figures moved to
  Insights → "Today in numbers" (`src/app/day.tsx`). A status line only when something is wrong.
- **Rules** (was Blocks): your apps, closed at set times, for all your apps. One place for everything you can set.
- **One page per app** (`src/app/settings/app.tsx`): its limit, when it is closed, what happens by itself.
  Questions in plain words, the feature's name small above them. Changes hold at once.
- **Settings**: only the phone, the plan, help and privacy.
- The colors of the pause shields come back: violet = opening an app, green = scrolling, blue = Focus and blocks.
- One limit: the total is the sum of the App limits.

- **Focus and Strict mode are one**: Focus has a switch "Lock it" (Premium); a block with set times has the same switch;
  the automatic rules are "Locked by itself" under Rules. The name Strict mode is gone from the screens. (Geoff: yes, 2026-12-25.)
- **One pause for everyone**: the choice Gentle / Balanced / Firm is gone from the setup and the settings; everyone gets
  Balanced (8 s, a bit longer each time that day, longer past the limit). Geoff leaned to it, shown 2026-12-25.
- **The shield empties** on Today, as on the widget (`src/components/DrainShield.tsx`); the widget with one app shows it too.
- **Every function is free for one app** (Geoff, 2026-12-25): also the lock and the full week, about that app. Websites are free too (2026-12-25, later that day),
  so Premium is every app and nothing else. The Premium screen shows just that: 1 app, or all your apps (`src/components/OneOrAll.tsx`). Changing the free app waits while it is locked. The test app has a switch
  "Test: free version" at the top of Settings. Website, store, manual and scheduled tasks follow when this goes to `main`.

The engine, the pauses and the database are those of the real app.

## The test app
Profile `proef` (`EXPO_PUBLIC_PROEF=1`): "ScreenLimit Test", package `com.getscreenlimit.app.proef`, mint icon,
Premium open, no RevenueCat. Without that switch the app builds as ScreenLimit. It replaces the older test app on
the phone (same package). Build: `bash scripts/build-local.sh --proef out.apk`.

## Only here
Dutch and English. German, French, the manual, website and store texts follow if this version wins.

## Assumed, to be answered by Geoff
Time left first · set up per app · plain words first, feature name small · one limit.

## Builds
- 2026-12-25, commit 57e01b7: https://expo.dev/artifacts/eas/vvXbYnIu4Xx0349fbj6qHvcSq8RXFRfkn1xWlKAYCnY.apk (not yet tried on a real phone)
- 2026-12-25, commit 4665b5c: https://expo.dev/artifacts/eas/g1ot9n8fSqZ_CFitj61lJh4cpWADCyXZjXtCIzF50LY.apk (clear maximum, Android look, buttons)
- 2026-12-25, with the lock on Focus: https://expo.dev/artifacts/eas/llLsAiZ01KlPBzDL9zriG040PImigbm8V88fJ3l7tug.apk
- 2026-12-25, one pause for everyone: no Expo link (the free uploads are used up until 2027-01-01), file sent in the chat (buttons confirmed good on a real phone in the build before)
- 2026-12-25, commit 50a3d9c, the emptying shield: file sent in the chat (ScreenLimit-Test-5.apk)
- 2026-12-25, commit ef7efc3, everything free for one app: file sent in the chat (ScreenLimit-Test-6.apk)
- 2026-12-25, one difference on the Premium screen, websites free: file sent in the chat (ScreenLimit-Test-7.apk)
- 2026-12-25, commit c5ec886, clearer prices (month, year with the saving, lifetime with its end date): file sent in the chat (ScreenLimit-Test-8.apk)
- 2026-12-25, commit 025d83a, status light and a real Free choice: file sent in the chat (ScreenLimit-Test-10.apk; 9 was never sent)
- 2026-12-25, commit 4b25162, name on the widget: file sent in the chat (ScreenLimit-Test-11.apk)
- 2026-12-25, commit 9edbc0e, wide widget for one app: file sent in the chat (ScreenLimit-Test-12.apk)

**2026-12-25, prijzen.** Geoff laat de prijzen zoals ze zijn (39,99 / 6,99 / 59,99, straks 119,99 / student 19,99), maar ze moeten duidelijker. Voorbeeld in `paywall.tsx`: achter elke prijs staat "per jaar", "per maand" of "één keer", en boven de knop staat "Wat je betaalt": vandaag en daarna. Nog niet goedgekeurd, nog niet in een testapp.

**2026-12-25, volgorde van de prijzen (idee van Geoff, voorbeeld).** Eerst Maandelijks, dan Jaarlijks met "Bespaar 52%" (uitgerekend uit de echte prijzen, blijft voorgeselecteerd), dan Voor altijd met de einddatum van het aanbod in plaats van "−50%". `LIFETIME_OFFER_ENDS` (31 maart 2027) is een voorbeeld: Geoff kiest de datum vóór de lancering, en op die dag gaat de prijs in Play Console echt omhoog. Geoff keurde dit goed (2026-12-25): geen proefperiode bij Maandelijks, alleen de 30 dagen bij Jaarlijks. De einddatum is nog open.

**2026-12-25, het lampje terug (Geoff).** Bovenaan Vandaag, `src/components/StatusLight.tsx`: groen "Beschermd", amber "Trager", rood "Staat uit", langzaam knipperend; tik opent `/health`. Rood is hier een uitzondering op "amber, nooit rood", alleen voor een storing van ScreenLimit zelf. De titel "Vandaag" is weg uit de kop (staat al in de tabbalk). Het meldingenvel komt niet zolang ScreenLimit uitstaat. In testapp 9.

**2026-12-25, gratis echt kunnen kiezen (Geoff liep vast).** De vakken "Gratis" en "Premium" op het Premium-scherm zijn nu de keuze zelf. Bij Gratis verdwijnen de prijzen. In de testapp bleef Premium aan na "Doorgaan met de gratis versie"; die knop (en het kruisje in de start) zet nu "Test: gratis versie" aan. In testapp 10, die testapp 9 vervangt.

**2026-12-25, naam op de widget (Geoff).** Schild en "ScreenLimit" bovenaan in het midden van de alles-in-één-widget (`Name` in `src/widgets/TimeLeftWidget.tsx`). Maakt iemand de widget heel laag of zet die grote letters aan, dan valt de naam weg zodat de ringen leesbaar blijven. In testapp 11.

**2026-12-25, widget met één app (Geoff).** Geen ring meer in de hoek met een gat ernaast: schild, icoon, naam, wat er nog over is (groot) en een balk over de volle breedte (`One` in `TimeLeftWidget.tsx`). Vanaf twee apps blijven het ringen. De naam ScreenLimit staat dichter bij de bovenrand (`NAME_TOP`). In testapp 12.
