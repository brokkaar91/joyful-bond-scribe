# Handleiding: je ScreenLimit-marketingteam

## Wat zit er in deze map?

```
screenlimit-team/
├── CLAUDE.md                ← gedeelde kennis voor alle agents (product, toon, harde regels)
├── HANDLEIDING.md           ← dit bestand
├── run-dagrun.ps1           ← start de dagrun automatisch (zie stap 5)
├── run-weekstart.ps1        ← start de weekstart automatisch (zie stap 5)
├── .claude/
│   ├── settings.json        ← welke acties de agents zonder vragen mogen doen
│   └── agents/
│       ├── directie/        growth-director (de baas)
│       ├── content/         content-lead + 6 specialisten (slimme artikelen)
│       ├── aso/             aso-lead + 2 specialisten (Google Play-pagina, reviews)
│       ├── community/       community-lead + scout + reply-writer
│       └── kwaliteit/       brand-guardian (poortwachter)
├── docs/                    strategie, contentplan, gepubliceerd, community-log
├── input/                   jouw materiaal, bijv. reviews om te beantwoorden
└── output/                  alles wat het team maakt
```

**Hoe het werkt:** jij praat alleen met de growth-director. Die verdeelt het werk over de afdelingshoofden, en die sturen hun specialisten aan. Alles wat klaar is, gaat langs de brand-guardian. Goedgekeurd werk staat in `output/ready/`, afgekeurd werk met feedback in `output/rework/`.

---

## Stap 1 — Eenmalig instellen

1. Zorg dat Claude Code op je computer staat (zie https://code.claude.com/docs).
2. De map staat al op je computer: `C:\Users\Geoffrey\Projects\screenlimit-team`.
3. Open `CLAUDE.md` en vul de regel met `TODO Geoff` in: de belangrijkste features, het prijsmodel en de lanceerdatum. **Dit is belangrijk:** agents mogen geen features verzinnen, dus wat hier niet staat, noemen ze niet.
4. Lees `docs/strategy.md` en `docs/content-plan.md` door en pas aan wat niet klopt.

## Stap 2 — Het team starten

Open PowerShell (Windows-toets, typ "PowerShell", Enter) en ga naar de map:

```
cd $HOME\Projects\screenlimit-team
```

Tip: in Verkenner kun je ook de map openen, in de adresbalk `powershell` typen en op Enter drukken. Dan sta je meteen in de goede map.

Start de directeur:

```
claude --agent growth-director
```

De eerste keer vraagt Claude Code of je deze map vertrouwt. Kies "ja".

## Stap 3 — Opdrachten geven

Typ één van deze opdrachten:

| Opdracht | Wat er gebeurt |
|----------|----------------|
| `Weekstart` | Plan voor de week, 2 artikelen, ASO als nodig, community-run, controle, weekrapport |
| `Dagrun` | Community-team zoekt gesprekken en maakt 5 conceptreacties |
| `Schrijf 1 artikel` | Eén artikel over het volgende open onderwerp |
| `Schrijf artikel over #9` | Eén artikel over onderwerp 9 uit het contentplan |
| `Gepubliceerd: <titel> <url>` | Werkt published.md en het contentplan bij |

Een weekstart duurt een tijdje, want er werken veel agents achter elkaar. Je ziet ze bezig onder je invoerregel.

## Stap 4 — Na een run

1. Kijk in `output/ready/`. Daar staat alles wat goedgekeurd is.
2. **Artikelen:** lees ze na (zo'n 5 minuten), zet ze op je site en geef de directeur `Gepubliceerd: <titel> <url>`.
3. **Community-reacties:** open de links, pas de tekst aan zodat hij echt als jij klinkt, en plaats hem zelf. Zet daarna in `docs/community-log.md` bij "Geplaatst" `ja` of `nee`.
4. **Play Store-pagina:** kopieer de beste varianten naar de Google Play Console.
5. Vul elke week de KPI-tabel onderaan `docs/strategy.md` in. Dan kan de directeur bijsturen.

---

## Stap 5 — Automatisch laten draaien (als het goed loopt)

Je kunt het team ook zonder chatvenster laten werken:

```
claude -p --agent growth-director "Dagrun"
```

In de map staan twee kant-en-klare scripts: `run-dagrun.ps1` en `run-weekstart.ps1`. **Belangrijk:** start het team eerst minstens één keer gewoon (stap 2) en kies "ja" bij de vraag of je de map vertrouwt. Zolang je dat niet gedaan hebt, negeert Claude Code de toestemmingen in `.claude/settings.json` en blijft een automatische run steken.

Test ze eerst één keer met de hand (rechtsklik → "Uitvoeren met PowerShell") en kijk daarna in `output\run.log`.

Werkt dat, dan laat je Windows ze automatisch starten. Plak in PowerShell deze twee regels (één voor één):

Dagrun, elke werkdag om 9:00:
```
schtasks /create /tn "ScreenLimit Dagrun" /tr "powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\Geoffrey\Projects\screenlimit-team\run-dagrun.ps1" /sc weekly /d MON,TUE,WED,THU,FRI /st 09:00
```

Weekstart, elke maandag om 8:30:
```
schtasks /create /tn "ScreenLimit Weekstart" /tr "powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\Geoffrey\Projects\screenlimit-team\run-weekstart.ps1" /sc weekly /d MON /st 08:30
```

Je ziet de taken terug in de app **Taakplanner**, waar je ze ook kunt uitzetten of verwijderen. Je computer moet aan staan en je moet ingelogd zijn op het moment dat de taak start.

Let op: in deze automatische modus kan niemand op "toestaan" klikken. Daarom staat in `.claude/settings.json` wat de agents zonder vragen mogen (bestanden lezen en schrijven, zoeken op internet). Blijft een automatische run toch hangen, start het team dan één keer gewoon (`claude --agent growth-director`) en kies bij een vraag om toestemming "altijd toestaan".

**Het team plaatst of verstuurt nooit zelf iets.** Dat is bewust: jij houdt de controle over wat er online komt.

---

## Kosten en snelheid

Elke agent verbruikt je Claude-limiet. Daarom gebruiken de zoekende specialisten het lichte model (`model: haiku`) en de schrijvers en leiders `model: sonnet`. Wil je meer kwaliteit, verander dan in een agentbestand `sonnet` in `opus`. Wil je zuiniger, verander het in `haiku`. Of draai minder artikelen per week.

## Later uitbreiden

Volgens het plan komen er later nog drie afdelingen bij: **Social media**, **PR en partnerships** en **Analytics**. Je kunt Claude Code vragen:

> Maak een social-lead agent met twee specialisten, in dezelfde stijl als de agents in .claude/agents/, en voeg hem toe aan de growth-director.

Zet nieuwe afdelingen ook in de `tools:`-regel van `growth-director.md`, anders mag de directeur ze niet inschakelen.

## Problemen oplossen

- **"Agent niet gevonden":** sluit Claude Code af en start opnieuw vanuit de map `screenlimit-team`.
- **Een agent aanpassen:** open zijn bestand in `.claude\agents` (verborgen map; zet in Verkenner via "Weergeven" de verborgen items aan), of vraag het gewoon aan Claude Code.
- **Een agentbestand laadt niet:** controleer of het bestand begint met `---` op de eerste regel en een `name:` en `description:` heeft.
- **Wil je zien wat er misgaat:** start met `claude --agent growth-director --debug`.
- **Een agent doet iets wat je niet wilt:** open zijn bestand in `.claude/agents/` en pas de instructies aan. Het zijn gewone tekstbestanden.
