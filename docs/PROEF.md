# The trial: two simpler versions in one test app

Branch `proef/a-en-d`, started 2026-12-21. Read `CLAUDE.md` first, then this file. This file wins
where they differ, on this branch only.

Geoff finds the app cluttered ("nog wat rommelig"). He saw two clickable models and wants to feel both
on his own phone before he chooses, with three new ideas in them, and without touching the real code.

| | Model (open it, click through it) | Pictures |
|---|---|---|
| **Eenvoudig** ("het werkt gewoon", option D) | `design/proef/versie-eenvoudig.html` | `design/proef/schermen/versie-eenvoudig.png` |
| **Regels** (option A) | `design/proef/versie-regels.html` | `design/proef/schermen/versie-regels.png` |

The models are the source of truth for look, order and Dutch words. Where a model is silent, the rules
below decide; where those are silent, decide yourself and note it in the log at the bottom.

**Geoff's answers (2026-12-21), do not ask again:** one test app with a switch between the versions ·
only he tests, through a download link · Dutch and English · version A's tab is called "Regels" (EN "Rules").

## Limits

1. **Only this branch.** Never push, merge or rebase onto `main`, no pull request. `main` is the live
   app and the live website, and another conversation works on it.
2. **Hands off:** `website/`, `docs/store/`, `docs/PLAY-RELEASE.md`, the scheduled tasks, Play Console,
   Brevo, Buffer, Cloudflare. Never `eas build --profile production`; leave the existing profiles alone.
3. **"One change, everywhere" is paused here:** only the app, only `nl.json` and English. German and French
   may miss the new texts: let the i18n test on this branch check Dutch only and say why in a comment.
   No manual, no store texts. The winner gets all of that later, on `main`.
4. The hard rules in CLAUDE.md stay: privacy, every pause escapable, no new trackers or risky permissions,
   48 dp, reduced motion, warm tone. `AccessibilityDisclosure` stays word for word (Google requires it).
5. Commit and push after every step. Geoff's usage limit can stop the session at any moment.

## 1. The test app

Everything below only when `EXPO_PUBLIC_PROEF=1` (new EAS profile `proef`, extends `preview`, so an APK with
a link). Without it the app must build exactly like the real one; that makes the winner easy to move later.

- Name "ScreenLimit Test", package `com.getscreenlimit.app.proef`, scheme `screenlimitproef`, own label
  "ScreenLimit Test" in Android's accessibility list, own icon (same shield, mint background) so Geoff never
  mixes them up.
- The real package name is written out in `src/app/settings/apps.tsx`, `src/app/onboarding/apps.tsx`,
  `src/store/onboarding.ts` and `src/store/icons.ts`; the widgets use `screenlimit://`. Take both from one
  place. Neither app may ever pause the other.
- Both apps on at once gives two pauses. If the real app is installed, say so once, with how to switch its
  accessibility off for the trial.
- Purchases cannot work in this package: use `EXPO_PUBLIC_PREMIUM_PREVIEW=1`, no RevenueCat calls.
- EAS needs a new keystore for a new package, and refuses to make one with `--non-interactive`. Run the
  first build in a pseudo-terminal and answer the prompt with yes; later builds run non-interactive.
  Token: `EXPO_TOKEN=proxy-injected npx eas-cli@latest build --platform android --profile proef`.
  Never commit a keystore.

**The switch.** First start: "Welke versie wil je eerst proberen?" with two cards. After that a card
"Proef" at the top of Settings in both versions, with: Eenvoudig / Regels · Premium: alles open / als gratis
klant · speel de eerste minuut opnieuw af · laat een voorstel zien (idea 3). Switching keeps all data and
opens the other version at its first screen. Both versions share the stores, the database and the engine.

## 2. The engine (shared)

The visit model, the priority rule (a block before a limit before a pause, never two in a row) and the
Scroll limit stay as they are. New, in pure tested logic next to `src/lib/pauseDecision.ts`, and in
`src/lib/__tests__/phone.test.ts` (the make-believe phone that plays whole evenings):

- **Closed app**: a chosen app can be "Dicht" for good (the left end of the slider). Today `0` minutes means
  "no limit" (`limitFor`), so keep that and store closed apps apart.
- **Closed when the time is up**, per app: with it, the app is closed for the rest of the day once its
  minutes are used; without it, the longer pause as now. Also mid-app, like a limit running out.
- **Not today** (idea 1): closed until 06:00; pressed after midnight, that same morning.
- All three show the existing block screen (`src/app/pause/hard-block.tsx`) with a line that says why and
  when it opens again, and the same way out as an App block: "Toch openen · 10 min". Only Strikt uses the
  strict way out (wait 15 minutes, or 3 emergency opens a week).

| Why | Dutch line | English line |
|---|---|---|
| Focus | Instagram is dicht tot 15:00 | Instagram is closed until 3:00 PM |
| A moment | Nacht. Weer open om 07:00 | Night. Open again at 7:00 AM |
| Dicht | Jij hebt Instagram dichtgezet | You closed Instagram |
| Time is up | Je tijd voor vandaag is op | Your time for today is up |
| Not today | Vandaag niet meer. Weer open om 06:00 | Not today anymore. Open again at 6:00 AM |

Clock per country, as everywhere (`formatClock`). A free customer keeps today's free limits
(`FREE_LIMITS`: 3 apps, 1 moment, Focus up to 30 minutes); Strikt, "Dicht als je tijd op is", websites and
an own scroll time are Premium. The paywall opens when someone taps such a thing, never before.

## 3. Version Eenvoudig

One screen, no tab bar. Two things to set, time and Focus; the rest happens by itself.

- **Home.** "Vandaag" and the gear; the ring with the time left of all apps with a limit; one sentence
  ("9u 18m terug deze week ›"); the apps with their time left; the Focus button fixed at the bottom. With four
  apps everything fits on 360 × 740 dp without scrolling; with more, the list scrolls and the button stays.
- **States to design and look at:** nothing left ("Op", amber) · every app free (ring shows time used) · no
  apps yet · first day (no time back yet) · Focus or a moment running (violet, "15:00, dan gaan ze weer open",
  rows locked) · detection off (amber line instead of the sentence, to the health screen) · no usage access.
- **App sheet.** Slider: Dicht, 5, 10, 15, 20, 30, 40, 45, 60, 75, 90, 120, Vrij. Switch "Dicht als je tijd op
  is". At the bottom, quietly: "Uit ScreenLimit halen" (missing in the model).
- **Focus sheet.** 15 min, 30 min, 1 uur, tot morgenochtend (end of the night moment, else 07:00); one tap
  starts. Strikt. "Vanzelf aan": the moments (the existing App blocks, same table), with a new one.
- **Plus.** One search field over installed apps, most used first; something with a dot is a website (Site block).
- **Week sheet**, from the sentence; "Meer cijfers" opens the existing Insights screen.
- **Settings**, from the gear: "Gaat vanzelf" (pause Kort/Gewoon/Lang = the three existing styles, Scroll limit,
  heads-up), "Alles zelf regelen" (opens the Regels screen of the other version), then Premium, language,
  widgets, permissions, help, privacy, export, delete.
- **First minute.** Welcome · usage access (needed to know the four biggest apps) · which apps · how much time
  together (spread over the apps by use) · when do you want rest · accessibility with the disclosure, and the
  other permissions as they are now · home, with "Klaar. De rest gaat vanzelf." No age, no years, no account.
- Sheets slide up, can be dragged down, and close with Android's back. No feature names except Focus and Strikt.

## 4. Version Regels

Three tabs: Vandaag, Regels, Inzichten. Every setting has one place.

- **Vandaag** fits on about one screen: how much is left (with a bar), time back, Focus with four times and
  Strikt, where the time went today, "Hierna". Gone from here: Your tools, Opened, Pauses, Scroll meter, week chart.
- **Regels**: the apps, then three steps with a shield that fills up: Pauze, Limiet (App limit, Scroll limit),
  Blokkade (the App blocks with switches, Site block, one button "Nieuw blok": set times, all day, a website).
  Under it the apps one by one; tapping one shows the three steps for that app.
- **App limit**: minutes per app, and "Is je tijd op?": een langere pauze, or dicht voor vandaag (sets the per-app
  switch of the other version for all apps; if they differ, say "Per app verschillend").
- Strict mode is no longer a screen: it is the switch Strikt on Focus and on a block. The old strict rules
  become: after 23:00 = a night block with Strikt, always = a block all day, over my limit = dicht voor vandaag.
- **Inzichten** gets Opened, Pauses and the Scroll meter of today. **Settings** loses the five feature rows.

## 5. The three ideas, in both versions

1. **"Vandaag niet meer"** (EN "Not today anymore"): a third, quiet choice on the pause and on the Scroll limit pause,
   under "Toch openen". One tap: that app is closed until 06:00. All three stay in view on 360 × 640 dp.
2. **Focus next to the wifi button**: a Quick Settings tile (Kotlin `TileService` in `modules/pauseloop-native`).
   Tap = Focus with the last used length (30 min the first time), without opening the app; the tile then shows
   "tot 15:00"; tap again = stop, unless Strikt. It has to work when the app is not running: try a headless task or
   native storage the watcher reads; only if that really fails, open the app like the widget does, and tell Geoff.
   A row "Zet Focus in je snelmenu" in the app (`requestAddTileService` from Android 13; below that, one line of help).
3. **A suggestion at the right moment**: at most one a week, on the home screen, yes or no, measured on the phone only.
   Night: an app from the list used for 10 minutes or more after 23:00 on 3 of the last 7 nights and no moment
   covers 23:00 → "Gisteren zat je tot 00:40 op TikTok. Zal ik je apps om 23:00 dichtdoen?" (Ja, elke dag / Nee).
   Easier: under 70% of a limit on 5 of 7 days → "Zal ik 10 minuten van Instagram af halen?". After "Nee" the same kind
   stays away for four weeks. Never blaming, only the fact and the offer.

## 6. Order and checks

1. Test app and switch, with both versions as empty shells. **Build it and give Geoff the link once this installs
   next to the real app**, so problems with the package or keystore show up first.
2. Engine. 3. Eenvoudig. 4. The ideas. 5. Regels. 6. Look at everything, fix, build, hand over.

- Every step: `npm run typecheck`, `npx eslint src`, `npx jest --ci`, `python3 scripts/check-native.py`,
  `npm run check:bundle`; run them next to each other. GitHub does not check this branch.
- Look at every screen and every state yourself: `tools/preview/README.md` (browser build with a made-up phone),
  Dutch and English, 360 × 640 and 360 × 780. Compare with the models.
- Nothing here has run on a real phone until Geoff did it. Say so.

## 7. What Geoff gets at the end

In Dutch, short: the download link, then `docs/PROEF-TEST.md` (a checklist of about 15 lines, for both versions,
with what he should see). Installing: allow the browser to install apps; then, on Android 13 and newer, first
Instellingen → Apps → ScreenLimit Test → ⋮ → "Beperkte instellingen toestaan", otherwise Android greys out the
accessibility switch for apps from outside Google Play; and switch the accessibility of the real ScreenLimit off
during the trial. End with the three questions that decide: which one did you open without thinking, what did you
look for and not find, and which one would you give to a friend?

## Log

- 2026-12-21: branch made from `main` (7790c67) with the models, this brief and the preview tool.
- 2026-12-21, step 1: test app, first screen, switch and card "Proef". Everything hangs on `src/config/trial.ts` and
  `src/store/trial.ts`; new screens live in `src/proef/` and `src/app/proef/`. The existing routes stay and show the
  chosen version, so every link in the app keeps working. Decided along the way:
  - Putting the real app to rest = "Gedwongen stoppen", not only its accessibility switch: without that switch it falls
    back on usage access and would keep pausing. The note opens the right Android page.
  - The trial follows the phone's language (the real app starts in English). Newsletter, invites and RevenueCat are off.
  - On the paywall the button opens everything ("Alles open") and nothing is bought.
  - Regels uses the existing onboarding.
- 2026-12-21, step 2: the engine (`src/lib/closed.ts`, `src/store/closed.ts`). Decided along the way:
  - In the trial a Focus or moment that is not strict shows the block screen too, not the breathing pause.
  - "Toch openen" wakes up after one breath (8 s) and gives 10 minutes. With more reasons at once, the one that lasts
    longest is shown. Choices on this screen count as pauses in Insights. A strict block always goes first.
  - A closed app has 0 minutes and does not count in the total. "Vandaag niet meer" is not on websites.
- 2026-12-22, step 3: Eenvoudig (`src/lib/simple.ts` for the sums, `src/proef/`, `src/app/proef/start.tsx`). Decided:
  - Sheets are part of the screen, not a Modal, so the paywall opens over them and they are still there afterwards.
  - A new app starts with 30% less than its usual, on a stop of the slider, and joins every moment that covers all apps.
    Apps leave all moments when they leave ScreenLimit, unless a strict moment runs.
  - Blocked websites are rows in the same list ("Dicht"). As a free customer the fourth app rests ("Doet niet mee").
  - A moment is named after its hours (Nacht, Ochtend, Middag, Avond) and has days to choose; the model had no days.
  - The pause and scroll rows in Settings go one step further with each tap. In the evening the scroll pause never
    waits longer than 15 minutes (as in the real app).
  - First minute: a browser is never switched on by itself; no paywall at the end; "Niet nu" at the rest question.
- 2026-12-22, step 4: the ideas. Decided:
  - Tile (`FocusTileService.kt`, `src/services/focusTile.ts`): no headless task needed. A tap is kept on disk by the
    native side, holds at once for its own detectors, and JavaScript puts it in the books when it runs. Before the first
    launch (or without apps) a tap opens the app. A strict Focus ignores the tap. "Tot morgenochtend" is not remembered.
  - Suggestion (`src/lib/suggest.ts`, `src/proef/Suggestion.tsx`): stays the day it came, then goes by itself. "Easier"
    only when the smaller limit would have fitted those days too. If last night was not a late one, it says how many
    nights it was. The button on the card Proef shows an example of each kind in turn, marked "Voorbeeld"; "Ja" there
    really does it.
- 2026-12-22, step 5: Regels (`src/proef/rules/`, sums in `src/lib/rules.ts`). Decided:
  - `/blocks` is the tab Regels in both versions; Eenvoudig opens it with "Alles zelf regelen" and gets a way back.
    `/settings/budget` is the new App limit page. `/settings/hard-block` goes to Regels: strict is a switch on Focus and
    on a block. Site block has its own page (`/proef/sites`), an app too (`/proef/app`).
  - Changes on App limit and on an app's page hold at once, without "Opslaan". App limits go in steps of five minutes.
  - "Dicht voor vandaag" is Premium, as strict is in the real app. "Altijd dicht" on an app's page is the other
    version's "Dicht", so both versions always agree.
  - The switches of the blocks on an app's page are about that app in the block, not about the whole block.
  - "Nieuw blok" also has the ready-made blocks of the real app. Seintjes moved to "Je telefoon" in Settings.
- 2026-12-22, step 6 (first part): every screen of both versions looked at in Dutch and English, also on a small phone, as a free customer, without permissions and without apps. Fixed: "Je tijd is op" during a Focus, a resting app in the total, the tab bar over "Nieuw blok". Checklist for Geoff: `docs/PROEF-TEST.md`.
- 2026-12-22, step 6: full test app built from commit 0164590 (EAS build 5f8684ba, profile `proef`): https://expo.dev/artifacts/eas/3Mv-lZgrL-Os-27l8GYAM-d1g5wUMGIZqBl9Xx-IOi8.apk . Not yet tried on a real phone.
- 2026-12-22, permissions made easier (Geoff chose options 1 and 2, with the light way behind "Niet nu"). `src/proef/permissions/`:
  - The first minute asks for two switches instead of four, in both versions: usage access and the Accessibility Service.
    "Display over other apps" is asked only without that service: Android lets an app with a connected accessibility
    service open its own screen. **To be proven on Geoff's phone**; if it fails there, overlay comes back as a third.
  - Before each switch a small phone that plays the taps, about 7 seconds, over and over (Geoff, 2026-12-22; a still list
    with numbers when "Remove animations" is on; `SwitchPicture`, steps in `src/lib/switchSteps.ts`; Samsung and
    Xiaomi have one page more). Google's explanation and the tick stay, on a page of their own, before it.
  - ScreenLimit comes back by itself after usage access and overlay too (`SettingsLauncher.comeBackWhen`). Android may
    refuse that; the picture says to tap back then. Back without the switch on: "Hij staat nog niet aan", with help.
  - Notifications are asked once on the home screen after the first full day, as a heads-up before the limit (`HeadsUp`).
    "Ja" brings up Android's own small question; a no there is final, nobody is sent on to the settings page.
- 2026-12-22: build with the two switches and the small phone: commit a2da03d, EAS build 1cce7821, https://expo.dev/artifacts/eas/GXpaLLluBiO3Vzk4pBq6rsA2htYNd-uZ1zCBwnQF4nY.apk
- 2026-12-22, permissions on one screen (Geoff: not two separate ones, and an example that looks like Samsung's own settings):
  - `src/proef/permissions/Permissions.tsx` replaces SwitchOn and the usage page, in both versions, right after the welcome.
    The switch that is next is open; coming back opens the other. Google's explanation and the tick stay in front of the
    second: ticking swaps the explanation for the example, on the same screen.
  - The example has the colors of Android's settings (`skins.ts`): Samsung's or plain Android's, dark or light like the phone
    itself (`isSystemDark`, new in Kotlin). Dutch labels of Samsung's menu are from memory, not checked on a phone.
- 2026-12-22: build with one permission screen: commit 6be0104, EAS build 1ed75a24, https://expo.dev/artifacts/eas/cZpkf4knBTPgxDBQeFErqTtHPoXDhkZaJbDPCBRC3h0.apk
- 2026-12-22 (Geoff): the example plays only at the Accessibility Service; usage access and the slower way have one line of text.
- 2026-12-22: build with the example only at accessibility: commit 398bbe3, EAS build 0f0b2219, https://expo.dev/artifacts/eas/1glPwUg3u8yA_QjFeWfW2ujZkcUFK9cK3euWrXjba8k.apk
