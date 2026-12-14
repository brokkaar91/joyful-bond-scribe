# PauseLoop8

> Use your phone. Don't let it use you.
> Pause before you scroll. Think before you prompt.

An Android awareness app about phone and AI overuse, for young adults (18–29) in
the Netherlands and Flanders. Open an app you selected and a figure 8 draws
itself over it in eight seconds — up to breathe in, down to breathe out — with
one sourced fact. Then you choose: let it go, or open anyway. For AI apps the
question is "can you do this without AI?"

Everything stays on the phone. No analytics, no ads, no trackers.

## The 8

The pause *is* the name. A vertical lemniscate travelled once in exactly eight
seconds: the top loop is the in-breath, the bottom loop the out-breath, and the
crossing in the middle is the moment of choice. Longer pauses are more loops of
the same 8 (16 s, 24 s), never a different shape.

The geometry is ported from `design/fig8.py` into `src/components/fig8.ts`, and
`Figure8.tsx` animates it with Reanimated on **one** shared clock, so the stroke,
the orb, the lobe glows and the In/Out pills cannot drift apart.

One subtlety worth knowing before you touch it: the lemniscate's natural
parametrisation is *not* constant-speed — sampling `t` evenly bunches points up
near the crossing by more than 2×. `evenPoints()` resamples by arc length so the
orb travels at a steady speed, and the stroke animates in real path length
rather than parameter space. Both facts are pinned by tests in
`src/lib/__tests__/fig8.test.ts`.

## Layout

```
src/
  app/            Expo Router screens (onboarding, pause, tabs, settings)
  components/     Design system + the 8
  lib/            Pure logic — all of it unit-tested
  data/           Facts, goals, known packages, feed-filter rules, OEM guides
  db/             SQLite schema and repositories
  store/          Zustand stores
  services/       Foreground watcher, notifications
  native/         Typed wrapper around the native module
  theme/          Aurora Glass tokens (docs/brand/BRAND.md), reduced motion
modules/pauseloop-native/   Kotlin: detection, pause launcher, config plugin
design/           The design canvas — visual source of truth
website/          Static Astro site, same theme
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
