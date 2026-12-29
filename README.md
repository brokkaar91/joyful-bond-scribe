# Turtle Mode

> Slow wins.

An Android app for people from 16 to 25 who lose hours to TikTok, Instagram and YouTube. A turtle guards your apps, and you play the only game
you win by putting your phone away. English and Dutch.

What it does, how it looks and why: [`docs/TURTLE.md`](docs/TURTLE.md). The rules for working on it: [`CLAUDE.md`](CLAUDE.md).

Everything stays on the phone: no account, no analytics, no ads. The only network traffic is buying Premium.

## Layout

```
src/
  app/          Screens (Expo Router): the start, the five tabs, the shield, settings
  deal/         The agreement: its sentence, its words and the sheets
  game/         Shells, ranks, the race, missions and medals
  turtle/       The turtle and the small drawings, as shapes
  widgets/      The home-screen widgets
  lib/          Pure logic, all of it tested
  store/        What the app remembers (Zustand, SQLite)
  services/     The watcher, notifications, buying Premium
  data/         Known apps, legal texts
modules/pauseloop-native/   Kotlin: sees which app opens, puts the shield on screen, the pill next to the clock
site/           The website: one page, privacy and terms
store/          The Google Play page: texts and pictures
marketing/      Clips and the plan for young people
tools/preview/  The whole app in a browser: pictures, a walk through it, three phone sizes
tools/turtle/   Makes the drawings, icons and widget letters
scripts/        Checks, and building the test app
```

Native code stays thin: it reports which app came to the front and puts the shield on screen. Everything else is decided in TypeScript, where
it can be tested.

## Checks

```sh
npx tsc --noEmit -p . && npx eslint src && npx jest
python3 scripts/check-native.py
node tools/preview/keys.js          # every text in both languages, none unused
```

A test app: `scripts/build-local.sh --proef out.apk`. The accessibility service only works in a real build on a real phone, never in Expo Go.
