# Concept: twee verklaringen voor Google preciezer (nog niet ingevuld)

Gecontroleerd tegen de code op 25 december. `docs/PLAY-RELEASE.md`, hoofdstuk 4, is nog niet aangepast.

## Foreground service (Special use)
De huidige tekst zegt dat de dienst alleen draait als er apps gekozen zijn. De code kijkt daar niet naar, en na
herstel van Toegankelijkheid blijft hij stil draaien. Vervang door:

```
Detects which app is in the foreground so the pause the user set up can be shown. It is a fallback: it starts when the Accessibility Service is switched off or unavailable (for example in Android's Advanced Protection mode) and usage access is granted, and stays idle if that service comes back. It shows a persistent notification while running. The user can stop it at any time by stopping the app in Android.
```

## Accessibility API, één zin
Android stuurt scrollmeldingen van alle apps; ScreenLimit gooit de rest weg. Vervang
"it receives scroll events (TYPE_VIEW_SCROLLED) for the user-selected apps only" door
"it processes scroll events (TYPE_VIEW_SCROLLED) for the user-selected apps only and discards all others".

## Ook
Release-opmerkingen en testergids beschrijven deels dingen die niet in versiecode 18 zitten ("Done for today",
twee schakelaars). Versie 19 uploaden lost dat op.
