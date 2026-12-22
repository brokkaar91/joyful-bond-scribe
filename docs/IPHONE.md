# ScreenLimit on the iPhone

Branch `iphone`, started 2026-12-22 from `main`. Read `CLAUDE.md` first, then this file. This file wins where
they differ, on this branch only.

Geoff wants an iPhone version of the app. It stays one code base: screens, texts (English, Dutch, German, French),
stores, database, facts and the RevenueCat code are React Native and shared. What sees, pauses and closes apps is
Android code today. That part has to be written again in Swift, on Apple's Screen Time API.

**Where things stand.** Android goes first: it is in the closed test, not in the store yet. The layout of the app
is still open (`docs/TODO.md`, section 5: options A and D, and a board with six places). So build the part *under*
the screens first. Do not redesign screens here: whichever layout wins has to run on both phones.

## Limits

1. **Only this branch.** Never push to `main`, no pull request until Geoff asks. Merge `origin/main` in before each
   step, so the branch does not drift. Never rebase or force-push it.
2. **Android stays exactly the same.** Differences go behind `Platform.OS` or in `.ios.ts(x)` files. Before every
   push: typecheck, lint, tests, `python3 scripts/check-native.py`, `npm run check:bundle`.
3. **Hands off:** `website/`, `docs/store/`, `docs/PLAY-RELEASE.md`, the scheduled tasks, Play Console, Brevo,
   Buffer, Cloudflare, and the other branch (`proef/a-en-d`). Never `eas build --profile production`.
4. The hard rules in `CLAUDE.md` stay: privacy, every pause escapable, no trackers, warm tone, reduced motion.
   Nothing may block uninstalling, so never use Apple's `denyAppRemoval`.
5. Nothing that costs money, no forms or agreements in Geoff's name. No keys or certificates in the chat or the repo
   (`.p8`, `.p12`, App Store Connect API key).
6. Commit and push after every step. Geoff's usage limit is shared by all his conversations and can stop you any time.

## What Apple allows

Checked in Apple's documentation on 2026-12-22. The pages are easiest to read as JSON:
`https://developer.apple.com/tutorials/data/documentation/<page>.json`.

| Topic | Fact | Page |
|---|---|---|
| Choosing apps | Only through Apple's own picker. We get opaque tokens: no names, no icons, no app ids. They are void once the permission is withdrawn | `familycontrols/familyactivitypicker`, `familycontrols/familyactivityselection` |
| Screen over an app | A shield with a fixed layout: background, icon, title, subtitle, one or two buttons. No view or animation of our own | `managedsettingsui/shieldconfiguration` |
| Its buttons | Close the app, defer, or nothing. **From iOS 26.5 also `openParentalControlsApp`: it opens ScreenLimit.** From iOS 26.4 the second button can offer up to three choices, such as "15 more minutes" | `managedsettings/shieldactionresponse`, `managedsettingsui/shieldconfiguration/secondarybuttonsubmenuitems` |
| Limits | An event fires once a chosen app has been in front for a set time; our extension can then shield it. A schedule lasts at least 15 minutes, 20 at most at a time | `deviceactivity/deviceactivityevent`, `deviceactivity/deviceactivitycenter/monitoringerror` |
| Screen-time numbers | Only inside a report extension that draws them itself. It has no network and nothing may leave it, so the app itself never knows the minutes | `deviceactivity/deviceactivityreport` |
| Permission | One question, confirmed with Face ID or Touch ID. It can be withdrawn in Settings at any time | `familycontrols/authorizationcenter` |
| Handing the app out | The holder of the Apple account must ask Apple for Family Controls, for the app **and for each extension**. Needed for TestFlight and the App Store. During development it comes with the paid Developer Program | `familycontrols/requesting-the-family-controls-entitlement`, `xcode/configuring-family-controls` |
| Builds | Since 2026-04-28 uploads must be made with Xcode 26 or later. We are on Expo SDK 53: choose an Xcode 26 `image` in `eas.json`, or upgrade to SDK 54 or later | [Apple](https://developer.apple.com/news/upcoming-requirements/), [Expo](https://expo.dev/blog/app-store-connect-minimum-sdk-26) |

**Not checked yet; check before you build on it:**
- After ScreenLimit opened from the shield, how does someone get back to the app they wanted?
- How does Geoff test on a real iPhone before Apple approves, and without a Mac? The
  [react-native-device-activity](https://github.com/kingstinct/react-native-device-activity) README says you are
  stuck with local Xcode builds until all ids are approved.
- An EAS build for the simulator should not need an Apple account, so it can prove that the Swift code compiles.
- That library (0.6.1, February 2026, Expo 52 and up) is a head start, but may not know the buttons of iOS 26.4 and
  26.5. The other route is our own Swift module with extensions through `@bacons/apple-targets`.
- Which iPhones we support. The full pause needs iOS 26.5; decide what older versions get, with a source on how
  many people still use them.

## What that means per feature

A first sketch, yours to correct.

| Feature | On the iPhone |
|---|---|
| Pause | The shield invites; its button opens ScreenLimit for the 8 seconds with a fact; "Toch openen" lifts the shield for that app. Before iOS 26.5: the shield with its own two buttons |
| Scroll limit | Scroll distance cannot be measured. 15 minutes in the app since the last pause, through an event |
| App limit, Daily limit | An event at the limit, then the shield |
| App block, Focus | A shield with a schedule; anything under 15 minutes needs another way |
| Strict mode | Only our own rules inside the app |
| Site block | Web domains; check which browsers follow it |
| Screen time, years, week | Our own report extension, drawn in Aurora Glass. The first-time story cannot use measured minutes: ask for the daily average (Settings → Screen Time) or let the extension draw it |
| Lists of chosen apps | Names and icons only through Apple's own label for a token, so a small native view |
| Widgets | WidgetKit, and Focus as a control |
| "ScreenLimit is off" | The permission status. No battery settings, no brands: simpler than on Android |
| Payments | RevenueCat with its own `appl_` key, products in App Store Connect |

## Order of work

1. **Facts and pictures (small, first).** Settle the open points and correct the tables. Then make one page for Geoff
   (an Artifact, in Dutch, Aurora Glass): what stays the same, what will be different, what an iPhone cannot do, and
   how the pause will look on an iPhone. Below it his own list, with where to click and what to paste: the Apple
   Developer account, the permission form for the app and each extension, and an iPhone to test on. Ask him, once and
   together, what only he knows: which iPhone and iOS he can test on, whether he has a Mac, account as a person or
   as a company. Then stop and ask whether to go on.
2. **The app runs on iOS without closing apps.** `ios` in `app.config.ts`, `npx expo export --platform ios` works,
   screens about Android settings get an iPhone text or stay hidden, nothing breaks without the native module.
3. **Swift:** permission, picker, shield, pause, limits, blocks, report. Prove each part with a cloud build for the
   simulator, and write down what only a real iPhone can show.
4. **With Geoff's Apple account:** his iPhone, TestFlight, payments, App Store texts and pictures.

## Log

- 2026-12-22: branch and brief made. The preview tool (`tools/preview`) comes from the branch `proef/a-en-d`.
