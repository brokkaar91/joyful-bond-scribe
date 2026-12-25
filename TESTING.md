# TESTING.md — ScreenLimit testen op je eigen telefoon

Checklist voor Geoff. Dit moet op een **echte Android-telefoon**: merken dat je een app opent
werkt niet in een browser of simulator. Reken op een half uur. Zie je iets anders dan hier staat,
maak dan een screenshot en stuur hem naar Claude.

## Vooraf

1. Installeer de nieuwste versie via de testlink van Google Play (Interne of Gesloten test).
2. Open ScreenLimit. Bovenaan Vandaag moet **Beschermd** staan, met een groen lampje.
3. Kies bij Instellingen → Apps in elk geval Instagram en nog een app die je veel gebruikt.
4. Staat de proefapp **ScreenLimit Test** nog op je telefoon? Zet hem uit bij Toegankelijkheid, of verwijder hem.
   Anders pauzeren twee apps tegelijk, en zie je steeds twee pauzes na elkaar.

### Of: de testversie met Premium (een APK)

Dezelfde app, met Premium altijd aan. Handig voor hoofdstuk 1 tot en met 5. Kopen (hoofdstuk 6) en de
gratis versie (hoofdstuk 7) test je hier niet mee: daarvoor heb je de versie uit Google Play nodig.

1. Staat ScreenLimit er al op via Google Play? Verwijder die eerst. Android weigert de APK anders, want de
   handtekening is anders. Je instellingen en cijfers op die telefoon ben je dan kwijt. Een eerdere APK
   hoef je niet te verwijderen.
2. Open de downloadlink op je telefoon en tik op het bestand. Android vraagt of je browser apps mag
   installeren: zet dat aan en tik op **Installeren**. Waarschuwt Play Protect, kies dan toch installeren.
3. Samsung zegt dat Auto Blocker het tegenhoudt? Instellingen → Beveiliging en privacy → **Auto Blocker** uit.
   Zet hem na het testen weer aan.
4. Zegt Android bij een schakelaar "Beperkte instelling" (bijna altijd bij Toegankelijkheid, soms ook bij
   gebruikstoegang)? Ga dan naar de Instellingen van je telefoon → Apps → ScreenLimit → ⋮ rechtsboven →
   **Beperkte instellingen toestaan**. Probeer de schakelaar daarna opnieuw. Staat die regel er niet, tik
   dan eerst nog een keer op de geblokkeerde schakelaar.
5. Controle: Instellingen → Premium in ScreenLimit zegt **Testversie**.

Klaar met testen? Verwijder de APK en installeer ScreenLimit weer via de testlink van Google Play.
Zolang de APK erop staat, krijgt die telefoon geen updates van Google Play.

## 1. De pauze

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 1.1 | Open Instagram | De pauze komt meteen, zonder feitje, met drie knoppen in beeld: "Iets anders doen", "Toch openen" en paars "Vandaag niet meer" |
| 1.2 | Tik na de pauze op **Toch openen** en open een paar Reels en profielen | Geen nieuwe pauze |
| 1.3 | Ga naar je beginscherm en open Instagram **binnen een minuut** weer | Geen pauze: dat is hetzelfde bezoek |
| 1.4 | Wacht **twee minuten** en open Instagram weer | De pauze komt opnieuw, en duurt langer |
| 1.5 | Zet je scherm twee minuten uit en ontgrendel met Instagram nog open | De pauze komt opnieuw |
| 1.6 | Open je bankapp en DigiD of itsme | Nooit een pauze |
| 1.7 | Tik op de pauze op **Vandaag niet meer** en open Instagram meteen weer | "Vandaag niet meer", met "Instagram gaat om 06:00 weer open". Onderaan staat twee minuten lang "Per ongeluk getikt? Zet terug" |
| 1.8 | Kijk bij Blocks → App block | Een paarse kaart met Instagram en **Weer openen**. Tik je daarop, dan is alles weer gewoon |
| 1.9 | **Belangrijk.** Zet in de instellingen van je telefoon "Weergeven over andere apps" (of "Bovenop weergeven") uit voor ScreenLimit, laat Toegankelijkheid aan, en open Instagram | De pauze komt nog steeds. Komt hij niet, meld dat dan meteen: dan moet die toestemming terug in de start |

### Vier vaste pauzeschermen en de noodknop (nieuw op 25 december)

Elke pauze heeft dezelfde opzet, met een schild in een vaste kleur: paars bij het openen van een app, groen bij de
Scroll limit, blauw bij Focus, een blok en "Vandaag niet meer", paars met een slot bij Strict mode. Zie je bij dezelfde
functie een keer iets anders, stuur dan een screenshot.

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 1.10 | Vergelijk de pauze bij het openen met die van de Scroll limit (2.1), Focus (3.3), "Vandaag niet meer" (1.7) en Strict mode (3.4) | Steeds dezelfde opzet, met de vaste kleur die erbij hoort |
| 1.11 | Blocks → Apps → App limit: zet Instagram op 1 minuut meer dan je vandaag al gebruikte. Open Instagram, tik op **Toch openen** en blijf erin | De volgende pauze komt pas na 5 minuten, niet al na 1 minuut |
| 1.12 | Tik op een pauze rechtsboven op **Noodgeval** en houd de knop 3 seconden ingedrukt | De app gaat meteen open, en je krijgt er 10 minuten geen pauze |
| 1.13 | Tik later die dag bij een andere app weer op **Noodgeval** | "Je hebt hem vandaag al gebruikt. Morgen is hij er weer." |

## 2. Scroll limit en App limit

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 2.1 | Scrol 15 minuten door in Instagram | Midden in de app komt de pauze: "Even pauze van Instagram", met hoe lang en hoe ver je scrolde. Eronder je minuten van vandaag en hoe vaak je hem opende |
| 2.2 | Tik op **Nog 5 minuten** en scrol door | Na 5 minuten komt hij weer |
| 2.3 | Blocks → Apps → App limit: zet Instagram op 5 minuten meer dan je vandaag al gebruikte. Blijf erin | Na 5 minuten komt de langere pauze, ook midden in de app |
| 2.4 | Tik bij een app op **✕** | Er staat "Geen limiet"; die app krijgt alleen nog de gewone pauze |

## 3. Blokken

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 3.1 | Maak bij Blocks een blok dat over 5 minuten begint. Open Instagram en blijf erin | Op de minuut dat het blok begint, komt het blokscherm over Instagram |
| 3.2 | Tik op **Toch openen · 10 min** en blijf erin | Na 10 minuten is het blokscherm terug |
| 3.3 | Start op Vandaag een **Focus** van 15 minuten en open Instagram | "Instagram staat op pauze", met tot hoe laat |
| 3.4 | Instellingen → Strict mode → starten | Eerst een vraag of je het zeker weet; daarna is er geen stopknop |
| 3.5 | Zet een strikte regel aan, sla op, zet hem weer uit en sla op | "Je wijziging gaat morgen in"; vandaag blijft de regel gelden |

## 4. Als Android ScreenLimit uitzet

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 4.1 | Zet in Android bij Toegankelijkheid ScreenLimit uit | Een melding "Je pauzes staan uit", en op Vandaag een kaart. Staat "Bovenop andere apps" aan, dan neemt de reserve het over: geen melding, en het label **Trager** |
| 4.2 | Tik op de kaart of het label → **Weer aanzetten** en zet de schakelaar aan | Je komt vanzelf terug in ScreenLimit |

## 5. Je cijfers

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 5.1 | Vergelijk de widget "Totale schermtijd" (Instellingen → Widgets op je beginscherm) met Digitaal welzijn | Ongeveer gelijk (een paar minuten verschil mag) |
| 5.2 | Kijk na een paar dagen bij Inzichten | Alleen de dagen sinds je begon tellen mee als tijd terug; de dagen ervoor zijn grijs |
| 5.3 | Instellingen → Mijn gegevens exporteren | Android vraagt waar het bestand heen moet |

## 6. Kopen (als licentietester, zonder echt geld)

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 6.1 | Open het betaalscherm | Jaarlijks met "1 MAAND GRATIS", Maandelijks en Voor altijd, met de prijzen van Google. Staat er nog "7 DAGEN GRATIS", dan staat de nieuwe aanbieding in Play Console nog niet aan |
| 6.2 | Doe de studentencheck met een school-mailadres | Er komt een code, en daarna zie je de studentenprijs |
| 6.3 | Koop maandelijks en open het betaalscherm weer | "Je hebt Premium", met de knop om naar jaarlijks te gaan |
| 6.4 | Start (met een ander testaccount) het jaarabonnement met de gratis maand | De melding "Je gratis maand is begonnen", met tot welke datum hij gratis is. Daarna ben je terug waar je was. Er begint geen programma van zeven dagen meer |
| 6.5 | Zet meldingen voor ScreenLimit uit (Instellingen van je telefoon → Apps → ScreenLimit → Meldingen) en open Instellingen → Premium | Tijdens de gratis maand staat er "Meldingen staan uit", met een knop. Start je de gratis maand terwijl ze uit staan, dan vraagt de app er meteen om |

## 7. Gratis versie (één app)

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 7.1 | Kies bij het begin drie apps en tik op het betaalscherm op "Doorgaan met de gratis versie" | Op Vandaag staat welke app je gratis app is, en dat de andere rusten |
| 7.2 | Open je gratis app, en daarna een andere gekozen app | Alleen de gratis app krijgt een pauze |
| 7.3 | Instellingen → Je apps → tik op een app met "Rust" | De vraag of je die app liever pauzeert, of allemaal met Premium. Kies "Liever …" en die app krijgt voortaan de pauze |
| 7.4 | Tik op Vandaag op "Prima zo" | Het kaartje verdwijnt en komt niet terug |
| 7.5 | Blocks → Nieuw blok | Je gratis app staat er al in, met daaronder hoeveel apps er op Premium wachten. Sla op, en maak er nog een: er is geen maximum |
| 7.6 | Kies een andere gratis app (7.3) en kijk weer bij Blocks | Bij je blokken staat nu de nieuwe app |
| 7.7 | Vandaag → Focus, schuif naar 1 uur en start | Focus start zonder betaalscherm en sluit alleen je gratis app |
| 7.8 | Instellingen → Scroll limit → 10 min, en scrol 10 minuten in je gratis app | De pauze komt na 10 minuten. Na het ademen staat er op de knop "Nog 5 minuten, scherm dimt" |
| 7.9 | Tik op die knop en blijf in de app | Het scherm wordt langzaam donkerder en warmer, en is weer normaal zodra je de app verlaat. Uitzetten kan bij Instellingen → Scroll limit → Scherm dimmen |
| 7.10 | Kijk op Vandaag bij "Waar je tijd heen ging" | Er staat "Vandaag", zonder keuze voor week of maand. Met Premium staan die er wel |
| 7.11 | Open Inzichten | Je ziet je tijd terug en elke dag naast je oude gebruik. Daaronder staat één kaart: "Er zit meer in je week" |
| 7.12 | Tik op die kaart, op Strict mode, en op een eigen website bij Site block | Alleen hier zie je Premium |

## 8. De start, de meldingen en de widget (nieuw op 24 december)

Wil je de start opnieuw zien? Tik in ScreenLimit op Instellingen → **Alles verwijderen**. Je cijfers en
instellingen zijn dan weg, en ScreenLimit begint opnieuw. De toestemmingen blijven staan; zet ze eerst uit in je
telefoon als je die stappen ook wilt zien.

| # | Wat je doet | Wat je moet zien |
|---|---|---|
| 8.1 | Loop de start door | Er wordt om twee dingen gevraagd: je gebruiksgegevens (stap 1) en Toegankelijkheid (stap 8). Na het aanzetten kom je vanzelf terug in ScreenLimit |
| 8.2 | Kijk bij "Zo helpt ScreenLimit" | Drie voorbeelden staan meteen onder elkaar, en nergens een losse letter |
| 8.3 | Tik bij "Zet je schild aan" op **Niet nu** | Een vel van onder: "Het werkt ook zonder". **Later** brengt je gewoon verder |
| 8.4 | Stap 9: tik op **Zet op mijn beginscherm** | Je eigen beginscherm met de widget als voorbeeld, en Android vraagt of je hem wilt plaatsen |
| 8.5 | Rond de start af, open een gekozen app (de pauze komt) en ga terug naar ScreenLimit | Na een seconde komt van onder "Wil je op tijd een seintje?". **Meldingen toestaan** geeft de vraag van Android zelf. Daarna komt hij nooit meer |
| 8.6 | Kijk op je beginscherm naar de widget | Per app met een limiet een ring met hoeveel tijd er nog is, en het schild telt alles op |
| 8.7 | Zit een paar minuten in een van die apps en ga terug naar je beginscherm | De ring en het getal zijn meteen bijgewerkt |
| 8.8 | Tik op de widget op **15** | ScreenLimit opent met Focus aan. Terug op je beginscherm zie je een groen balkje met "nog 15 min", dat elke minuut korter wordt |
| 8.9 | Stop Focus in ScreenLimit | De vier tijden staan weer op de widget |
| 8.10 | Stond de oude Focus-widget nog op je beginscherm? | Dan is hij vanzelf de nieuwe geworden. Zo niet: verwijder hem en zet hem opnieuw neer |

## Meld dit altijd meteen

- Een pauze komt niet, of pas na een paar seconden
- Je kunt "Toch openen" niet bereiken
- Een app die je niet koos krijgt een pauze
- Bellen, berichten, bankieren of kaarten worden tegengehouden
- Een getal dat je niet vertrouwt, of een tekst die niet in je eigen taal staat
