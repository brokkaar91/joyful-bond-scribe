# ScreenLimit testen: korte gids

Twee delen:

- **Deel A** is voor je testers. Kopieer het in een mail of bericht. Het past op één scherm en
  kost ze zo'n 15 minuten op dag 1, daarna een paar minuten per dag.
- **Deel B** is voor jou: hoe je de test opzet, wat je terugvraagt en wat je met de
  antwoorden doet. De Play Store-regels (12 testers, 14 dagen) staan in `PLAY-RELEASE.md`
  §6 en staan hier niet nog eens.

---

# Deel A. Voor testers

## Welkom, en bedankt!

ScreenLimit helpt je minder op je telefoon te zitten. Als je een app opent die jij hebt
gekozen (Instagram, TikTok…), komt er een korte pauze voordat je verder gaat. Jij kiest altijd
zelf: "Do something else", "Open anyway" of "Done for today".

Je hoeft niets te "kunnen". **Gebruik de app gewoon zoals je zelf zou doen, en schrijf op
wat je vreemd, lastig of onduidelijk vindt.** Dat is precies wat we willen weten.

### Dag 1: installeren en instellen (±15 minuten)

1. Je bent lid van de testgroep en hebt "Tester worden" aangetikt (zie de mail). Installeer
   ScreenLimit via de Play Store-link.
2. Open de app en loop de instelling door. Let hierbij op:
   - Begrijp je bij elke stap wat er gebeurt en waarom?
   - De app vraagt om **twee toestemmingen** (gebruiksgegevens en "Toegankelijkheid"), en na je
     eerste pauze om meldingen. Is duidelijk waarom, en voelde het veilig?
   - Kon je op elk moment terug of overslaan, en klopte dat?
3. Kies bij "Your apps" de apps die jou echt trekken. Staan jouw drie meest gebruikte apps
   bovenaan?
4. Open daarna een gekozen app. Je krijgt de pauze. Tik één keer op **Do something else**, één keer
   op **Open anyway** en 's avonds een keer op **Done for today**. Klopt het wat er dan gebeurt?

### Dag 2 tot 14: gewoon gebruiken, en één ding per dag proberen

| Dag | Probeer dit | Let op |
|---|---|---|
| 2 | Open een gekozen app, een paar keer na elkaar | Is de pauze te lang, te kort, irritant of juist fijn? |
| 3 | Kijk bij **Today** naar je cijfers | Kloppen ze met wat je zelf denkt? Zijn ze duidelijk? |
| 4 | Maak bij **Blocks** een eigen blok (bijvoorbeeld 23:00 tot 07:00) | Is het duidelijk hoe? Werkt het draaien aan de tijden? |
| 5 | Zorg dat het blok actief is en open dan een geblokkeerde app | Gebeurt er wat je verwacht? Kom je er ook weer uit? |
| 6 | Zet een limiet op één app (**Settings → App limit**, bijvoorbeeld 30 minuten per dag) | Krijg je een seintje als de tijd bijna op is, en een langere pauze als hij op is? |
| 7 | Bekijk **Insights**: je eerste hele week staat erin | Kloppen de cijfers? Snap je wat je gratis ziet en wat bij Premium hoort? |
| 8 | Zet een app uit of voeg er een toe (**Settings → Your apps**). In de gratis versie is dat één app: kies een andere | Was dat makkelijk? Begreep je welke app gratis is? |
| 9 | Zet **Settings → Language** op Nederlands en weer terug | Staan er zinnen in het Engels of fout vertaald? |
| 10 | Draai je telefoon in donkere stand of na 23:00 | Is de pauze dan prettig voor je ogen? |
| 11 | Bekijk Premium (het diamantje op **Today**) | Snap je dat gratis voor één app is, en Premium voor al je apps? Hoeveel kost het volgens jou, en vanaf wanneer? |
| 12 | Probeer de app uit te zetten of te verwijderen en weer te installeren | Wat gebeurt er met je gegevens? |
| 13 | Kijk naar je batterij en of de telefoon trager is | Merk je iets? |
| 14 | Beantwoord de 5 vragen hieronder | |

Je hoeft niet elke dag iets te doen. Slaat een dag over? Geen probleem, pak de volgende op.

### Wat we vooral willen weten (aan het eind, 5 vragen)

1. Heeft de pauze je een keer écht laten stoppen? Wanneer?
2. Wat vond je het irritantst?
3. Wat miste je?
4. Zou je de app aan een vriend aanraden? Waarom wel of niet?
5. Wat zou je ervoor over hebben? (Gratis, eenmalig, per maand: wat voelt eerlijk?)

### Iets kapot of raar? Zo meld je het

Mail **hello@getscreenlimit.com** of stuur je contactpersoon een bericht met:

- **Wat deed je?** ("Ik opende Instagram om 23:05.")
- **Wat verwachtte je?** ("Een pauze.")
- **Wat gebeurde er?** ("Niets, Instagram ging gewoon open.")
- Een **screenshot** als dat kan, en je **telefoonmerk** (Samsung, Xiaomi, Pixel…).

Het merk is belangrijk: Android-merken gaan verschillend om met apps op de achtergrond, en
dat is de grootste bron van fouten.

### Wat je weet over je gegevens

Alles blijft op je eigen telefoon. We gebruiken geen advertenties en geen volgprogramma's.
We lezen nooit je berichten of wat je typt; alleen de **naam** van de app die op dat moment voor
staat.

---

# Deel B. Voor jou: de test opzetten en beheren

## 1. Voor je begint (checklist)

- [ ] Een build staat op **Internal testing** in de Play Console, en je hebt hem zelf op je
      eigen telefoon geprobeerd.
- [ ] Je hebt één dag de app zelf gebruikt na dag 1 en 2 uit deel A. Zo vind je de grootste
      fouten voordat een ander ze ziet.
- [ ] De groep en de opt-in-link staan klaar (`PLAY-RELEASE.md` §6, stap 1 tot 4).
- [ ] De testmail bevat **Deel A** en niet alleen de link. Testers die niet weten wat je wilt
      weten, schrijven niets terug.

## 2. Wie vraag je?

Neem er **20** voor 12 die blijven (Google telt alleen wie 14 dagen aangemeld blijft).
Zorg voor een mix, want elk merk gedraagt zich anders:

| Wie | Waarom |
|---|---|
| 3 tot 4 mensen met **Samsung** | Meest voorkomend; strenge batterij-regels |
| 2 tot 3 met **Xiaomi, Oppo, OnePlus of Honor** | Stoppen apps op de achtergrond het snelst |
| 2 tot 3 met een **Pixel** | Zo bedoeld door Google; je referentie |
| 1 tot 2 met een **oudere telefoon** (Android 9 of 10) | Onze ondergrens |
| 2 tot 3 die **veel Instagram of TikTok** gebruiken | Je echte doelgroep, 18 tot 29 |
| 1 iemand die **niet technisch** is | Vindt de dingen die jij niet meer ziet |

## 3. Hoe volg je ze?

- **Dag 1:** stuur Deel A. Vraag iedereen om dezelfde dag "Tester worden" aan te tikken.
- **Dag 3 en dag 8:** één kort bericht: "Hoe gaat het? Iets opgevallen?" Niet vaker.
- **Dag 14:** stuur de 5 vragen opnieuw als je ze nog niet binnen hebt.
- Houd een simpele lijst bij (spreadsheet): **naam · merk · Androidversie · aangemeld ja/nee ·
  gemeld problemen**.

## 4. Wat doe je met de antwoorden?

Sorteer elke melding in één van deze vier:

| Soort | Wat doe je |
|---|---|
| **Blokkeert gebruik** (geen pauze, crash, kom er niet uit) | Direct fixen, nieuwe build |
| **Merk-probleem** (alleen op Xiaomi bijvoorbeeld) | Kijk of de uitleg op het scherm "Keep ScreenLimit running" (`src/app/settings/oem.tsx`) voor dat merk klopt; pas die aan |
| **Onduidelijk** ("ik snapte niet…") | Pas de tekst aan, dat is bijna altijd de oplossing |
| **Wens** ("ik mis…") | Zet in een lijst, alleen bouwen als meerdere mensen het noemen |

Gaat het om meerdere mensen? Dan weegt het zwaar. Eén persoon met een unieke wens is geen reden
om te bouwen.

## 5. Bij de aanvraag voor productie

Google vraagt hoe je testte en wat je verbeterde. Dit document helpt je antwoorden: noem
het aantal testers, de merken, en geef **twee of drie concrete dingen** die je door de test
aanpaste ("de pauze was te lang, nu korter"; "de uitleg bij Toegankelijkheid was onduidelijk, nu
herschreven"). Concreet en eerlijk scoort beter dan een lang verhaal.

## 6. Bij elke nieuwe build

Loop zelf dit lijstje door op een echte telefoon, voordat testers hem krijgen (15 minuten):

1. Schone installatie; onboarding tot het eind.
2. Een gekozen app openen geeft de pauze; "Do something else" en "Open anyway" werken.
3. Een blok maken, bewerken en verwijderen.
4. De tijdwielen kunnen draaien en slaan op.
5. Today en Insights tonen cijfers (met gebruiksgegevens aan) en geen cijfers zonder.
6. Taal wisselen naar Nederlands en terug.
7. Premium-scherm opent met "1 month free"; de gratis maand start (met een testaccount), en je komt terug waar je was, met een korte bevestiging.
8. App volledig sluiten en na een minuut weer openen: de pauze werkt nog steeds.
