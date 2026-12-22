# Opdracht voor Claude in Chrome: betalingen instellen

Voor Geoff. Kopieer alles onder de streep en plak het in het zijpaneel van Claude in Chrome.
Log eerst zelf in Chrome in bij **play.google.com/console** en **app.revenuecat.com**.
De namen en bedragen komen uit `docs/PREMIUM-SETUP.md`; verander je daar iets, pas dit dan ook aan.

---

Je helpt mij (Geoff) met de betalingen voor mijn Android-app **ScreenLimit** (pakketnaam `com.getscreenlimit.app`). Ik ben ingelogd bij Google Play Console en RevenueCat. Werk in het Nederlands en werk stap voor stap.

**Vaste regels**
- Neem alle ID's en bedragen **precies** over: de app zoekt op deze namen. Een product-ID kan na het opslaan nooit meer veranderen, dus lees het ID nog één keer na voordat je opslaat.
- Stop en vraag mij eerst bij: betalen, iets accepteren of ondertekenen (voorwaarden, verklaringen), mijn identiteit, iets verwijderen, en bij elke keuze die hier niet staat.
- Kopieer of toon nooit geheime sleutels (beginnen met `sk_`) of het JSON-bestand van een service account in de chat.
- Zie je iets anders dan verwacht (een knop heet anders, een stap kan niet), beschrijf dan wat je ziet en vraag wat te doen.
- Geef na elk deel (A, B, C) kort aan wat klaar is.

**A. Google Play Console → app ScreenLimit → Gebruikers laten betalen (Monetize) → Producten**

1. **Abonnementen → Abonnement maken**
   - Product-ID `screenlimit_premium`, naam "ScreenLimit Premium".
   - Basisplan `yearly`: automatisch verlengen, elk jaar, prijs **€39,99** (Nederland als basis; laat Google de andere landen omrekenen). Daarna voor de **Verenigde Staten** handmatig **$39.99**. Activeer het basisplan.
   - Aanbieding op `yearly`: ID `trial-30d`, geschiktheid **alleen nieuwe klanten** (nooit dit abonnement gehad), fase **gratis proefperiode 30 dagen**. Activeer de aanbieding. Staat er nog een oude `trial-7d`? Deactiveer die daarna.
   - Basisplan `monthly`: automatisch verlengen, elke maand, **€6,99**, VS **$6.99**. Geen aanbieding. Activeer.
2. **Abonnement maken**
   - Product-ID `screenlimit_student`, naam "ScreenLimit Premium (student)".
   - Basisplan `yearly`: automatisch verlengen, elk jaar, **€19,99**, VS **$19.99**. Activeer.
   - Aanbieding: ID `trial-30d`, alleen nieuwe klanten, gratis proefperiode 30 dagen. Activeer. Deactiveer daarna een oude `trial-7d`.
3. **In-app-producten (eenmalig) → Product maken**
   - Product-ID `screenlimit_lifetime`, naam "ScreenLimit Lifetime", prijs **€59,99**, VS **$59.99**. Activeer.
4. **Instellingen → Licentietests**: zet mijn Gmail-adres erbij (vraag mij welk adres), licentiereactie "RESPOND_NORMALLY".
5. **Winkelaanwezigheid → Store-instellingen → Contactgegevens**: e-mailadres `hello@getscreenlimit.com`. Vraag mij om bevestiging voor je opslaat.

**B. Google Play koppelen aan RevenueCat**

1. In RevenueCat: maak een project **ScreenLimit** en voeg een app toe van het type **Google Play**, pakketnaam `com.getscreenlimit.app`.
2. Volg de uitleg van RevenueCat bij **Service Account Credentials** om een service account te maken in Google Cloud en toegang te geven in Play Console (**Gebruikers en rechten**: rechten voor financiële gegevens en bestellingen/abonnementen beheren). Zeg mij bij elke stap wat je gaat doen; het JSON-bestand dat Google downloadt, upload ik zelf in RevenueCat.
3. Controleer daarna in RevenueCat dat de koppeling groen is ("Valid credentials"). Dat kan tot 36 uur duren; is hij nog niet groen, ga dan toch door met C.

**C. RevenueCat inrichten (project ScreenLimit)**

1. **Products**: importeer of voeg toe: `screenlimit_premium:yearly`, `screenlimit_premium:monthly`, `screenlimit_student:yearly`, `screenlimit_lifetime`.
2. **Product type**: open `screenlimit_lifetime` en zet het type op **Non-consumable** (niet consumable), anders kan een lifetime-aankoop nooit hersteld worden.
3. **Entitlements**: maak `premium` en koppel alle vier de producten eraan.
4. **Offerings**:
   - `default`, zet als **Current**. Packages: *Annual* (`$rc_annual`) → `screenlimit_premium:yearly`, *Monthly* (`$rc_monthly`) → `screenlimit_premium:monthly`, *Lifetime* (`$rc_lifetime`) → `screenlimit_lifetime`.
   - `student`. Package: *Annual* (`$rc_annual`) → `screenlimit_student:yearly`.
5. **API keys**: zoek de **publieke** Google Play-sleutel (begint met `goog_`). Die mag je mij laten zien. Maak géén geheime sleutel aan; dat doe ik zelf.

**Klaar?** Geef een lijstje: wat gelukt is, wat niet, en de `goog_`-sleutel. Die stuur ik naar mijn ontwikkelaar.
