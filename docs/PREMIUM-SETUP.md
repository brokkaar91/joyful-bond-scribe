# Premium instellen: Google Play + RevenueCat

Voor Geoff. De app is klaar voor betalingen; wat hieronder staat doe je één keer
in je eigen accounts. Zolang dit niet gedaan is, werkt de app gewoon als gratis
versie en zegt het betaalscherm dat kopen nog niet kan.

De namen (ID's) hieronder moeten **precies** zo overgenomen worden: de app zoekt
ernaar.

## 1. Google Play Console — producten

Ga naar je app → **Monetize → Products**.

**Abonnement 1: `screenlimit_premium`**

| Basisplan (ID) | Prijs NL/BE | Verlengt | Aanbieding |
|---|---|---|---|
| `yearly` | €39,99 per jaar | automatisch | Gratis proefperiode **30 dagen** (`trial-30d`), alleen voor nieuwe klanten |
| `monthly` | €6,99 per maand | automatisch | geen |

**Abonnement 2: `screenlimit_student`**

| Basisplan (ID) | Prijs | Verlengt | Aanbieding |
|---|---|---|---|
| `yearly` | €19,99 per jaar | automatisch | Gratis proefperiode 30 dagen (`trial-30d`), nieuwe klanten |

**Proefperiode van 7 naar 30 dagen zetten** (sinds 22 december 2026; één keer, ongeveer 5 minuten)

De lengte van een lopende aanbieding kun je niet veranderen. Je maakt dus een nieuwe en zet de oude uit.
Zo doe je het:

1. Play Console → jouw app → **Inkomsten genereren met Play** → **Producten** → **Abonnementen**
   (Engels: Monetize with Play → Products → Subscriptions).
2. Klik op de pijl achter `screenlimit_premium`. Klik bij **Basisabonnementen en aanbiedingen** op
   **Aanbieding toevoegen**, kies het basisabonnement `yearly` en klik weer op **Aanbieding toevoegen**.
3. Aanbiedings-ID: `trial-30d`. Deelnamecriteria: **Acquisitie van nieuwe klanten** →
   **Hebben nog nooit dit abonnement gehad**.
4. Bij **Fasen**: **Fase toevoegen** → **Kosteloze proefperiode** → **30 dagen**. Klik op **Opslaan** en
   daarna op **Activeren**.
5. Ga terug, klik op de pijl achter de oude aanbieding `trial-7d` en klik rechtsboven op **Deactiveren**.
   Wie al in een proefweek zit, houdt die.
6. Doe hetzelfde bij `screenlimit_student`.

In RevenueCat hoef je niets te doen: de app pakt vanzelf de langste gratis proef. De app laat altijd zien wat
Google Play echt aanbiedt. Zie je op het betaalscherm nog "7 dagen gratis", dan staat de nieuwe nog niet aan.

**Eenmalig product (in-app product): `screenlimit_lifetime`** — €59,99 (tijdelijk lanceringsaanbod; de gewone prijs is €119,99).
Lifetime blijft altijd te koop. Stopt het aanbod? Zet dan in Play Console de prijs van
`screenlimit_lifetime` op €119,99, en laat mij `LIFETIME_OFFER` in `src/config/billing.ts`
op `false` zetten. Dan verdwijnen "−50%" en "straks €119,99" uit de app en van de website.

Tip: laat Google de prijzen voor andere landen automatisch omrekenen, en zet daarna voor de
**Verenigde Staten** zelf ronde prijzen: **$39.99** per jaar, **$6.99** per maand, **$19.99**
student, **$59.99** lifetime (later $119.99). Amerikaanse prijzen zijn zonder btw; Google
rekent de sales tax er zelf bij. Doe hetzelfde voor het VK (£) als je wilt: £34.99, £5.99,
£16.99, £49.99.

## 2. RevenueCat — account en koppeling

1. Maak een account op revenuecat.com. Beginnen is gratis; ze rekenen pas een klein percentage boven een omzetgrens (zie hun prijspagina).
2. Maak een project **ScreenLimit** en voeg een **Google Play**-app toe met
   pakketnaam `com.getscreenlimit.app`.
3. Koppel Google Play via een *service account* (RevenueCat legt dit stap voor
   stap uit onder "Service Account Credentials").
4. **Lifetime is non-consumable.** In RevenueCat, open the product `screenlimit_lifetime` and set its type to
   **Non-consumable**. Since SDK 10 (react-native-purchases 10.16.2, 2026-12-19) RevenueCat consumes a
   one-time product that is marked consumable, and then it can never be restored.
5. **Entitlement:** maak er één met ID `premium` en koppel alle drie de
   producten eraan.
6. **Offerings:**
   - `default` (zet deze als *current*): packages *Annual* →
     `screenlimit_premium:yearly`, *Monthly* → `screenlimit_premium:monthly`,
     *Lifetime* → `screenlimit_lifetime`.
   - `student`: package *Annual* → `screenlimit_student:yearly`.
7. Kopieer de **publieke Android SDK-sleutel** (begint met `goog_`). Dit is
   geen geheim, maar hij hoort niet in de code op GitHub.

## 3. De sleutel aan de build geven

Klaar (2026-12-18): de publieke sleutel `goog_cRfJ…DpA` staat in `eas.json`, bij de profielen
development, preview, preview-premium en production (`EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`).
Het is een publieke sleutel: die is gemaakt om in de app te zitten en mag op GitHub. De geheime
sleutel (`sk_…`) komt nooit in de code. Maak een nieuwe build om hem te gebruiken.

## 4. Testen zonder echt geld

- Kopen werkt alleen in een versie die via Google Play is geïnstalleerd:
  upload de build naar **Testing → Internal testing** en installeer via de
  testlink.
- Zet jezelf onder **Setup → License testing** als tester. Je betaalt dan
  niets, en Google laat proefperiodes en verlengingen in minuten verlopen in
  plaats van dagen, zodat je de hele challenge snel kunt doorlopen.
- Alleen de schermen en de challenge bekijken, zonder Play Store:
  `npm run build:apk:premium`. In die testversie is Premium ontgrendeld en
  start de challenge zonder aankoop. **Nooit** voor de Play Store gebruiken.

## 5. Voor de lancering

- Play Console → **Policy → App content**: het betaalscherm toont prijs,
  proefperiode en de datum van de eerste betaling, en hoe je opzegt. Dat is
  wat Google eist.
- Laat de abonnementsvoorwaarden (en de tekst op de website onder /terms)
  juridisch nakijken.
- Studentenprijs: alleen na een code op een school-mailadres (de website stuurt die via Brevo;
  Gmail, Hotmail en andere privéadressen worden geweigerd). Daarvoor moeten in Cloudflare
  `BREVO_API_KEY` en `STUDENT_SECRET` (of `REFERRAL_SECRET`) staan; zonder die twee zegt de app
  "de studentencheck werkt nog niet". Mist er een school? Zet het domein in
  `website/scripts/school-domains-extra.txt` en draai `node scripts/build-school-domains.mjs`.
