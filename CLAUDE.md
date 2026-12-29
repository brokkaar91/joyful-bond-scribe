# Turtle Mode: project context for Claude Code

> **This branch (`schildpad`) is an app of its own.** Geoff, 2026-12-29: "Ja doe alles, het mag gewoon een nieuwe app
> worden, meer op de jongeren gericht. Dus ook de marketing, anders dan ScreenLimit."
> ScreenLimit lives on `main`, with its own website and store page. Never merge this branch into `main`, and never change
> ScreenLimit from here, without Geoff's yes.

**Read `docs/TURTLE.md` first**: what the app does, how it looks and why. `docs/DECISIONS.md` is ScreenLimit's history, up to
2026-12-28. It explains older code; where it conflicts with TURTLE.md, TURTLE.md wins.

## What we are building
An Android app for people from 16 to 25 who lose hours to TikTok, Instagram and YouTube. A turtle guards your apps, and you
play the only game you win by putting your phone away.

- **One agreement** for all your apps together ("I use my 3 apps 60 minutes a day in all, at most 10 in a row"), plus rules you add
  with a **+**.
- **The turtle stands in front of the app.** You breathe together for 8 seconds, and then you choose.
- **Walk away and you win shells.** They run your race of the week, raise your rank and earn new shells to wear.
- **Turtle mode** closes all your apps for a while. It is also the phrase people should start using: "I'm in turtle mode."

Name: **Turtle Mode**. Slogan: **"Slow wins."**, in Dutch **"Traag wint."** The turtle is called **Nitro** until you rename him:
"This is Nitro. He's not fast." / "Dit is Nitro. Hij is niet snel." All of it sits in `src/config/brand.ts`.

## Never like ScreenLimit
Google does not allow one maker to publish apps with "highly similar functionality, content, and user experience", and it can cost
the whole account. So: no shared sentences, pictures, titles, slogans, colors or logo. ScreenLimit is calm, dark and for everyone;
Turtle Mode is a game with a character, for young people. Never use "Take back your life." or "Less scrolling. More living." here.

## Young people: what we do and don't
- **From 16.** Never children: not in the app's age choices, not in a store picture, not in a video, not in a hashtag.
- **Under 18** the Premium screen says: ask your parents first. Never push anyone to buy, never count down, always show real money.
- **The game never pulls you back.** No lost progress, no "your turtle is sad", no reason to open the app to collect something.
  Everything counts by itself. Nobody can buy shells, and paying never makes the turtle faster.
- **No made-up people.** The others in the race are animals, and the app says so.
- **18+ sites**, not a blunter word (Geoff, 2026-12-29).

## Voice
Slow, dry, loyal. Nitro is never angry, never cute on purpose, never a coach. Short sentences. He jokes about himself, never about you.
- Good: "4th. No rush." · "All your apps are closed. Good call." · "Yesterday, the hare won. Happens to everyone."
- Not: "You failed", "Only 3 days left!", "Unlock your best self", three exclamation marks.
- American English. Dutch is written, never translated: plain spoken Dutch, with *je*. Both must be there for every text
  (`tr()` in English, `src/i18n/nl.json`); a test fails on a missing or unused one. German and French come later, written anew.

## Tech stack
- React Native with Expo SDK 53 (development build, not Expo Go), TypeScript strict. Navigation: Expo Router. State: Zustand.
- Kotlin in `modules/pauseloop-native` (its old name stays: renaming a native module is risky, and users never see it).
- SQLite on the phone. Everything stays there. RevenueCat only for buying Premium.
- App id `app.turtlemode`; the test app is `app.turtlemode.test` ("Turtle Mode Test"), so the two can live side by side.
- `targetSdkVersion 36`, `minSdkVersion 28`.

## Hard rules
1. **Privacy first.** No analytics, no ads, no trackers, no account. The only network traffic is buying Premium. `src/data/legal.json` is
   the privacy text and the terms, for the app and the website: when the app changes, that text changes in the same commit.
2. The accessibility service reads which app is in front, and the address bar of a browser only when someone closed a website. Never
   messages, never typing, tapping or scrolling in another app. `isAccessibilityTool` is never true.
3. **Always a fallback:** without the service, usage stats from a foreground service. Slower, but it works.
4. Never `QUERY_ALL_PACKAGES`, Device Admin, `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` or anything that blocks uninstalling.
5. **Every shield has a way out**, with an emergency opening once a day (not on gambling and 18+ sites, which people close on purpose).
6. No medical or therapeutic claims. A number about people always has a source.
7. "Remove animations" is respected: everything stands still. Touch targets at least 48dp, contrast at least 4.5:1.
8. Each situation has one fixed look that never changes. Red only for "your shield is off".
9. Colors only from `src/theme/colors.ts`. Logic in `src/lib` and `src/game`, with tests; native code stays thin.

## Checks, before every push
`npx tsc --noEmit -p .`, `npx eslint src`, `npx jest`, `python3 scripts/check-native.py`, `node tools/preview/keys.js` (0 missing, 0
unused). After a change on a screen also `tools/preview/walk.js` (someone using the app) and `fits.js` (three phone sizes, both languages):
see `tools/preview/README.md`. Look at every picture yourself. Then `scripts/build-local.sh --proef` makes the test app.

## Working with Geoff
- He is an entrepreneur, not a developer, and speaks Dutch. Explain in plain Dutch, short, with one recommendation.
- **Do it yourself**, start to finish. Only what truly needs him goes back to him: his accounts, his phone, payments, legal choices.
  Those steps are in `docs/TURTLE-STAPPEN.md`, exact enough to follow without help. Keep that file true.
- **Be honest**, also when it is negative. Share ideas unasked. Say what is not tested.
- **One change, everywhere**: app, both languages, `site/`, `store/`, `docs/`, and the marketing texts.
- After every milestone: how to test it on his phone, step by step.
- Commit small. Never commit secrets or keystores.
