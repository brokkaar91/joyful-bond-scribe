# ScreenLimit

> Take back your life. Second line: "Less scrolling. More living." (Dutch: "Minder scherm. Meer leven.")

An Android app blocker against doomscrolling, in English, Dutch, German and French. Open an app you
chose and a short breathing pause comes first, with one sourced fact. Then you choose: do something else, or
open anyway. Around it: Daily limit, App limit, Scroll limit, App block, Site block, Strict mode and Focus.

Everything stays on the phone. No analytics, no ads, no trackers.

Look and logo (the shield, the dark "Aurora" palette, Bricolage Grotesque and DM Sans): `docs/brand/BRAND.md`.

## Layout

```
src/
  app/            Expo Router screens (onboarding, pause, tabs, settings)
  components/     Design system and the pause screens
  lib/            Pure logic — all of it unit-tested
  data/           Facts, goals, known packages, feed-filter rules, OEM guides
  db/             SQLite schema and repositories
  store/          Zustand stores
  services/       Foreground watcher, notifications
  native/         Typed wrapper around the native module
  theme/          Aurora Glass tokens (docs/brand/BRAND.md), reduced motion
modules/pauseloop-native/   Kotlin: detection, pause launcher, config plugin
website/          Static Astro site, same Aurora look
scripts/          Repo checks
```

The split that matters: **native code stays thin**. It reports which app came to
the front and puts the pause on screen. Whether to pause, for how long, what the
budget means and what the lab learned are all decided in TypeScript, where they
can be tested.

## Getting it running

You need a real Android phone. The core mechanic cannot work on a simulator or
in Expo Go, because it depends on the accessibility service.

The quickest route needs no Android SDK locally — EAS builds it in the cloud and
gives you an installable APK:

```sh
npm install            # eas-cli is a devDependency, so `npx eas` resolves
npx eas login
npx eas init           # creates the EAS project (see note below)
npm run build:apk      # = eas build --platform android --profile preview
```

Two things that bite here:

- `eas-cli` is pinned as a devDependency deliberately: the bare name `eas` is an
  unrelated, empty package on npm, so `npx eas` outside this project fetches
  that instead and fails with "could not determine executable to run".
- `eas init` **cannot** write the project id into `app.config.ts`, because EAS
  only edits static `app.json`. `owner` and `extra.eas.projectId` are therefore
  committed by hand. If the project is ever recreated under a different account,
  update both by hand too — `eas init` will print the new id and then fail to
  save it.

Building locally instead (needs Android Studio with SDK 36 and `ANDROID_HOME`):

```sh
npm install
npx expo run:android      # builds a development build and installs it
```

Then grant the permissions the app asks for (or skip the accessibility one — the
fallback path is built, it is just a second or two slower).

```sh
npm test                            # the pure logic — runs anywhere
npm run lint
npm run typecheck
python3 scripts/check-native.py     # what can be checked without the Android SDK
```

The website:

```sh
cd website && npm install && npm run dev
```

## Where the rules live

`CLAUDE.md` holds the hard rules and `SPEC.md` the full scope. The ones that
shape the most code:

- **Privacy.** Usage data never leaves the device. The only network traffic is
  purchases and — if the user opts in — the minimal circle data in SPEC.md §9.
- **The accessibility boundary.** The service reads the foreground package name.
  It reads window *content* only for packages in a runtime allow-list, which is
  empty unless the user switched on Feed filter or Browser AI.
  `isAccessibilityTool` is not set: we are not an accessibility tool.
- **Always a fallback.** If accessibility is off or blocked, detection falls back
  to UsageStats polling. The app must work without it.
- **Never.** `QUERY_ALL_PACKAGES`, Device Admin,
  `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, or anything blocking uninstall.
  `scripts/check-native.py` fails if one appears.
- **Every pause is escapable.** The hard block is opt-in and always has a way
  out: a wait of 15 minutes (longer each time that day), then 10 minutes open.
- **Facts are data**, each with source, year and an evidence badge. No medical
  claims.

## Status

Phases 0–3 of SPEC.md are written, plus the groundwork for phase 5. Phase 4 (the
circle, which needs Supabase) and phase 6 (RevenueCat, the Play submission) are
not built. **Nothing has run on a device yet** — see `TESTING.md` for what to
check first.
