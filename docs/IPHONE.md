# ScreenLimit on the iPhone

Branch `iphone`, started 2026-12-22 from `main`. Read `CLAUDE.md` first, then this file. This file wins where
they differ, on this branch only.

Geoff wants an iPhone version of the app. It stays one code base: screens, texts (English, Dutch, German, French),
stores, database, facts and the RevenueCat code are React Native and shared. What sees, pauses and closes apps is
Android code today. That part has to be written again in Swift, on Apple's Screen Time API.

**Where things stand (2026-12-24).** Geoff said "Bouw de apple versie" on 2026-12-22. Steps 2 and 3 are done as far as a
computer can tell: the shared app runs on iOS, and the Apple side (permission, picker, shields, pause, limits, blocks, sites,
minutes) is Swift of our own. In the simulator the setup, the pause and "Open anyway" work, and iOS puts the cover back by
itself. **Nothing has run on a real iPhone yet**, and only there can the blocking itself be seen. Step 4 waits for
Geoff's Apple account. Android still goes first: it is in the closed test, not in the store.

The layout of the app is still open (`docs/TODO.md`, section 5). Do not redesign screens here: whichever layout wins
has to run on both phones.

**What Geoff decided for the iPhone:**
- As close to Android as possible (2026-12-22).
- **The pause has no time.** It is opening or closing, nothing else, and comes back at every opening as far as iOS lets
  us. Never write or build "open for … minutes" around the pause. Time belongs to the Scroll limit (2026-12-22).
- **Scroll limit: 10 minutes on the iPhone** (`src/config/scroll.ios.ts`). Android keeps 15.
- iOS 26.5 and later: proposed twice, not answered. The app is built for it.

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
| Choosing apps | Through Apple's own picker. We get opaque tokens: no names, no icons, no app ids (**exception: the EU, next section**). They are void once the permission is withdrawn. The shield extension does get the name and bundle id of the app it covers | `familycontrols/familyactivitypicker`, `familycontrols/familyactivityselection` |
| Screen over an app | A shield with a fixed layout: background, icon, title, subtitle, one or two buttons. No view or animation of our own | `managedsettingsui/shieldconfiguration` |
| Its buttons | Close the app, defer, or nothing. **From iOS 26.5 also `openParentalControlsApp`: it opens ScreenLimit.** From iOS 26.4 the second button can offer up to three choices, such as "15 more minutes" | `managedsettings/shieldactionresponse`, `managedsettingsui/shieldconfiguration/secondarybuttonsubmenuitems` |
| Limits | An event fires once a chosen app has been in front for a set time; our extension can then shield it. A schedule lasts at least 15 minutes, 20 at most at a time | `deviceactivity/deviceactivityevent`, `deviceactivity/deviceactivitycenter/monitoringerror` |
| Screen-time numbers | Outside the EU only inside a report extension that draws them itself. It has no network and nothing may leave it, so there the app never knows the minutes. **In the EU the app can read them, next section** | `deviceactivity/deviceactivityreport` |
| Permission | One question, confirmed with Face ID or Touch ID. It can be withdrawn in Settings at any time | `familycontrols/authorizationcenter` |
| Handing the app out | The holder of the Apple account must ask Apple for Family Controls, for the app **and for each extension**. Needed for TestFlight and the App Store. During development it comes with the paid Developer Program | `familycontrols/requesting-the-family-controls-entitlement`, `xcode/configuring-family-controls` |
| Builds | Since 2026-04-28 uploads must be made with Xcode 26 or later. We are on Expo SDK 53: see "Settled" below: 26.5 buttons need the 26.5 SDK, so in practice Xcode 26.6 | [Apple](https://developer.apple.com/news/upcoming-requirements/), [Expo](https://expo.dev/blog/app-store-connect-minimum-sdk-26) |

### In the EU an app may see more (iOS 26.4 and later)

Found in step 1; it changes the plan. Pages: `familycontrols/familyactivitydata`,
`familycontrols/authorizationstatus/approvedwithdataaccess`, `deviceactivity/deviceactivitydata/activitydata(filteredby:using:)`,
`bundleresources/entitlements/com.apple.developer.family-controls.app-and-website-usage`.

- With the status `approvedWithDataAccess` the app reads the installed apps (bundle id and token), visited web domains,
  category names, and the real activity data: minutes, pickups and notifications per app.
- Only for customers whose iPhone is in the EU **and** whose Apple Account has an EU country. Developing and testing works anywhere.
  So NL, BE, DE and FR yes; UK, Switzerland and the US no.
- It needs a second entitlement, "Family Controls App and Website Usage", and the user's explicit yes.
- **One app at a time on a phone.** If the user gives it to another app, our status falls back to `notDetermined`: detect that and say it kindly.
- Everything must also work when someone says no: Apple's picker, tokens, no numbers.
- Our privacy rule does not change: the data stays on the phone.
- **How the question looks** (simulator, iOS 26.5, 2026-12-23). First an alert: "“ScreenLimit” Would Like to Access App &
  Website Usage. This allows ScreenLimit to track app and website usage and set time limits." [Don’t Allow] [Continue]. Then a
  white sheet with App Usage, Website Usage ("which websites are visited, when, and for how long") and Limited Access ("Only
  one app or service can access this data at a time."), and [Allow with Passcode] [Don’t Allow]. The same for an American
  and a Dutch region, so what someone outside the EU really sees is still open.
- **Websites:** that question covers them, but the Swift code never asks iOS which ones were visited. So our texts say
  ScreenLimit "never looks at" them, not "never sees" them. Keep both true.
- Not found in the documentation: whether Apple must approve this second entitlement separately. Geoff can see it in the
  Capability Requests tab.

### Settled in step 1 (2026-12-22)

- **Back to the app after the pause.** Apple documents no way to return to a shielded app from a token. In the EU we
  know the bundle id, so "Toch openen" can open well-known apps by their own link (`instagram://`); apps without a known
  link, and everyone without data access: lift the shield and say "Je kunt nu terug naar Instagram". Whether iOS shows its
  small "back" link at the top left after `openParentalControlsApp` is not documented: real iPhone.
- **A pause per opening.** Nothing tells us an app was opened or left; the shield simply lies there until we lift it, and
  we choose when it returns. See "How it works" for what we do about that: it is back about two to three minutes after the user left.
- **Testing without a Mac.** The simulator build needs no Apple account
  ([Expo](https://docs.expo.dev/build-reference/simulators/)); it proves that the Swift compiles, not that blocking works. For a real iPhone,
  EAS internal distribution uses ad hoc profiles, and those need Apple's approval for the app and every extension
  (`xcode/configuring-family-controls`). Before approval only *development* profiles work. EAS's build code
  (`@expo/build-tools`, `resolveDistributionType`) does recognize a development profile, so hand-made development
  profiles through `credentials.json` may work without a Mac. **Read in the code, not tried**; the
  react-native-device-activity README says it cannot be done. Safest plan: ask for approval early.
- **Asking for approval.** Per identifier: Identifiers → the App ID → tab Capability Requests → Request. Only the Account Holder can.
  Apple gives no waiting time. Identifiers: `com.getscreenlimit.app` and, each with that in front, `.ActivityMonitor`,
  `.ShieldAction`, `.ShieldConfiguration`. (No report extension: in the EU our own screens show the minutes.)
- **Library or own code: our own Swift module** with extensions through `@bacons/apple-targets` (Expo 53 and up; knows the
  shield and monitor extensions). react-native-device-activity is still at 0.6.1 (2026-02-19), from before iOS 26.4, and its README
  mentions neither the new buttons nor EU data access. Use it as an example, not as a dependency.
- **Xcode and Expo.** `openParentalControlsApp` needs the iOS 26.5 SDK. Expo's images: SDK 53 gets Xcode 16.4 by
  default, SDK 57 gets Xcode 26.6. An Expo upgrade also touches Android, so it belongs on `main`, planned with the other
  conversation, not here. Until then the image `macos-tahoe-26.5-xcode-26.6` with SDK 53: that works, with the two repairs in `withScreenTimeNative.js`. The Xcode 27 images need the
  UIKit scene life cycle, which Expo offers from SDK 57.
- **Which iPhones: iOS 26.5 and up (proposal).** One version with the full pause and, in the EU, the numbers.
  Apple's last figures (June 7, 2026): 79 % of iPhones on iOS 26, 14 % on iOS 18
  ([Apple](https://developer.apple.com/support/app-store/)). That counts all of iOS 26, not 26.5, and there is no newer figure since
  iOS 27 came out in September. Older versions would need a second, poorer pause.
- **Site block.** The shield covers Safari and browsers that report their web use to Screen Time (`STWebpageController`). The
  separate web filter takes at most 50 sites and switches off private browsing in Safari. Which other browsers take part: real iPhone.
- **Under 18.** With a child account in Family Sharing a parent has to approve, not the user. Apple's pages do not say what
  someone of 13 to 17 without that sees: test it.
- **The App Store shows the seller.** An individual account shows Geoff's own legal name; an organization needs a legal entity and a
  D-U-N-S number. EU trader rules also put an address, phone number and email address on the store page.

## How it works

**One plan, one engine.** TypeScript decides, Swift carries out. `src/lib/iphonePlan.ts` turns the settings (apps, limits,
blocks, Focus, sites, quiet hours, texts in the user's language) into one JSON plan. The app writes it to the shared
folder (App Group) whenever something changes. Our three extensions read it there, because iOS runs them while the app is
closed. What lies over an app is decided in one place, `ios/Shared/Engine.swift`: no Apple frameworks in it, tested on
any computer, and in the same order as `src/lib/pauseDecision.ts` on Android.

| Piece (`modules/screentime-native`) | What it does |
|---|---|
| `ios/Shared/` | Plan, engine, texts on the shield, alarms, the shared folder. Used by the app and all extensions |
| `ios/ScreenTimeNativeModule.swift` | What JavaScript calls: ask permission, picker, set the plan, what happened, minutes |
| `targets/ActivityMonitor` | iOS wakes it at an alarm: minutes of use, a limit, the start or end of a block |
| `targets/ShieldAction` | A button on the shield was tapped |
| `targets/ShieldConfiguration` | What the shield says |
| `plugin/withScreenTimeNative.js` | Repairs for Xcode 26 with Expo SDK 53, no push entitlement |
| `src/native/*.ios.ts`, `src/services/*.ios.ts` | The same functions the screens already use on Android |

**The pause.** The shield asks: "Take the pause" or "Do something else". The first opens ScreenLimit
(`openParentalControlsApp`) with the breathing and the fact, then "Open anyway" lifts the shield and opens the app by its own
link, or says "You can go back now" (`src/app/pause/go-back.tsx`). A visit then runs until the user has left. iOS only
reports minutes of use, so we set an alarm for every minute: silence for a while, or the phone used elsewhere for 3
minutes, means the app was left, and the shield is back. When iOS gives no usable sign at all it returns after 15 minutes.
Tap "Take the pause" twice within a minute without ScreenLimit coming up, and the shield opens the app itself: a pause is
never a dead end (rule 5 in `CLAUDE.md`). A strict block has no such way out; its wait is in ScreenLimit.

**iOS is not a reliable witness.** Developers report that on iOS 26 it sometimes says at once that ten minutes were
used, or says nothing. So the engine never believes what cannot be true, asks again later, and writes it down ("early").

**Twenty alarms at most**, for everything together: five are for visits. At most 50 apps under a shield and 50 websites.

**Never tell iOS about alarms while holding the shared files.** `startMonitoring` and `stopMonitoring` call our own monitor
extension and wait for it, and that extension needs the same files. In the simulator (2026-12-24) the app and its extension
waited for each other this way after "Open anyway". So `ScreenTime.swift` first writes down what has to be over the apps and
lets go, and only then sets the alarms, one process at a time (`alarmWork` in `Alarms.swift`). `tests/phone.swift` runs our real extensions on
a pretend iPhone that behaves that way, and fails when someone brings this back.

**One key iOS cannot read stops them all.** iOS covers apps by their token. With one among them that it cannot decrypt it
refuses the whole list, and only says so in its own log ("Unable to set “shield.applications”", simulator, 2026-12-24). That can
happen after the permission was taken away and given back. So a token iOS cannot read is found and left out (`lost` in
`ScreenTime.swift`), the other apps stay covered, and it is tried again at every start. With the minutes iOS gives a new token by
itself; without them Today asks to choose those apps again (`LostAppsNotice.ios.tsx`).

**The app and its extensions share the covers**, because the store has a name: "These named stores are also automatically shared
between your app and all your app extensions" ([Apple](https://developer.apple.com/videos/play/wwdc2022/110336/)). Never use
one without a name.

**What an app is called.** Everywhere in ScreenLimit an app goes by one id. On an iPhone (`src/data/iphoneApps.ts`):

| The app | Its id | Its name |
|---|---|---|
| One we know (Instagram, WhatsApp, a bank) | Android's package name, so lists, history and rules are the same on both phones | Ours |
| Any other app iOS names by bundle id | `ios.<bundle id>` | iOS draws it in our lists and does not tell us, so our texts say "this app" |
| Ticked in Apple's list without the minutes | `ios.` and 12 characters of its token | The same |

Of Apple's own apps only those on its published list are offered: iOS also reports wallpapers and other things nobody opens. An
app we do not know by name is never switched on for the user.

**Nothing waits long for Apple.** iOS may refuse the minutes or never answer; the simulator does both. The app opens after
0.8 seconds at most without them, a question gets 8 seconds (1 after a phone that stayed silent), and then the last known answer
counts (`src/services/usageLog.ios.ts`). The list of apps gets 5 seconds, and then Apple's own list takes over.

**We hear of a yes before iOS is done with it.** For the first milliseconds it still refuses the list of apps and the minutes
(simulator, 2026-12-24). Asked only then, someone who said yes got Apple's bare list and "Nothing to measure yet". So what is
asked right after a yes is asked again: the list twice a second for 5 seconds (`PauseLoopNative.ios.ts`), the week for up to 8
(`store/onboarding.ts`), and unreadable apps after 1 and 4 seconds (`foregroundWatcher.ios.ts`).

### Per feature

"Minutes" means the extra permission in the EU. Everyone else, and everyone who says no, has the last column.

| Feature | On the iPhone | Without the minutes |
|---|---|---|
| Pause | Shield → ScreenLimit → open or not. Longer when a limit is used up, as on Android | An app without a name reads "this app"; the user goes back to it themselves |
| Scroll limit | Counts minutes in the app, not scrolling: a long video counts too. 10 minutes, then "Stop scrolling" or "5 more minutes" | Same |
| App limit, Daily limit | A heads-up at 80 %; at the limit the longer pause, at once | Same |
| App block, Focus, evening | Shield for as long as the block runs, also through the night | Same |
| Strict mode | No way out on the shield, the wait is in ScreenLimit. Taking away Screen Time in Settings always works | Same |
| Site block | iOS does it: Apple's own page, **without "Open anyway"**, and at most 50 sites | Same |
| Today, Insights, years, weekly report | Real minutes per app. No "times opened": Apple does not give that | No minutes, so no week and no years; pauses and blocks do count |
| Choosing apps | Our own list, most used first | Apple's own list; we show the names through Apple's label |
| Banks, phone, signing in | Never paused, recognized by name | Cannot be recognized: a text asks to leave them out |

**Not in this version, and why:** home-screen widgets (own WidgetKit work, later); inviting friends for Premium (Apple's rules
for rewards first); Google sign-in (Apple then also wants "Sign in with Apple"; the e-mail code works); dimming the screen
and "times opened" (iOS does not let an app do that or know that). The manual says it right for the iPhone: `src/data/manualPhone.ios.ts`.

**Belongs on `main`, for both phones.** Found here, fixed here for the iPhone only, because Android must not change on this
branch. Tell Geoff, or the conversation that works on `main`:

- `MAKES_ROOM` in `src/config/phone.ts`: on Today the switch "Today | Week | Month" sticks out of its card on phones of 360
  points wide, in all four languages, and on Blocks "now 15:30" does so in French. The heading next to it has to shrink. With
  large text the same goes for the top row of Today (Settings leaves the screen), the language button on Welcome and "Show 6 apps you hardly use".
- `src/app/onboarding/_layout.tsx`: without `initialRouteName: 'welcome'` choosing a language in the first step jumped to step 8.
  Seen on the iPhone. Not seen for Android, which can only be tried on a phone, but the code is the same.

**Launch advice: EU first.** Outside the EU (UK, US, Switzerland) an iPhone never shares its minutes, so Today and Insights
stay without numbers and the weekly report in Premium cannot be delivered. So: start with the EU storefronts, and decide about
the rest once we know what is left of Premium there.

### Only a real iPhone can show

1. Whether `openParentalControlsApp` really opens ScreenLimit. The whole pause rests on it, and no field report was found.
2. How soon after leaving the pause is back, and how often iOS calls an alarm too early or not at all.
3. The way back to the app: its own link (iOS may ask once "Open in Instagram?"), and whether iOS shows its small back link.
4. Whether the entitlement for the minutes needs its own approval, and what Apple asks outside the EU. If Apple holds it
   back: `MINUTES_FROM_APPLE = false` in `app.config.ts`, the rest keeps working.
5. Which browsers follow a site block, and whether it switches off private browsing in Safari.
6. What someone of 13 to 17 sees. With a child account a parent has to approve.
7. Whether the extensions stay within their memory (about 6 MB for the monitor).
8. How large Apple's label draws icon and name in our lists.

### Building and testing

```bash
npm run typecheck && npm run typecheck:ios && npm run lint && npm test     # both phones
SWIFTC=<path to swiftc> bash modules/screentime-native/tests/run.sh         # engine and extensions, also on Linux (Swift 6.1)
npm run check:bundle && npm run check:bundle:ios
PHONE=iphone python3 tools/preview/build.py                                 # every screen in a browser (tools/preview/shims/iphone.js)
npx eas build --platform ios --profile iphone-simulator --no-wait           # free, no Apple account
```

- The Swift tests: `tests/main.swift` checks the engine, `tests/phone.swift` runs the three extensions on a pretend iPhone made
  of small stand-ins for Apple's frameworks (`tests/apple/`). `ScreenTimeNativeModule`, `ChosenApps`, `AppLabelView` and
  `AppPicker` are only compiled in the cloud build. The Swift compiler for Linux: swift.org, 6.1 for Ubuntu 24.04.
- `tests/plan.json` is the plan both sides agree on. After a deliberate change: delete it, run the Jest test (it writes it
  again), then the Swift tests.
- The simulator build then uses the app like a person would (`scripts/ios-simulator.sh`, taps with Maestro in
  `scripts/ios-walk/`): the whole setup in English with a no to Apple and in Dutch with a yes, a pause, a while in the app,
  and the other screens by link. Pictures, videos, the app's notes for the extensions (`notes-…`) and iOS's own Screen Time
  log (`screen-time.log`) are the build's artifacts.
- **What a simulator can and cannot show** (iOS 26.5). After a yes it gives real keys for Apple's own apps, takes our covers
  ("Successfully set “shield.applications”") and wakes our extension on time. **It never draws a cover** ("Nobody cares that
  effective settings changed in groups ["shield"]"), has no Instagram and gives no minutes of use. So the tap on Apple's screen is
  written down by hand (`shield.py`). Do not wait for Apple's screen there again: that cost two rounds.
- **Proven there on 2026-12-24** (build `f40cd20f`): at "Open anyway" ScreenLimit took the cover off Reminders, both were closed,
  and exactly three minutes later iOS started our monitor extension, which put the cover back. Next to it an app with a key iOS
  cannot read was left out, and Reminders stayed covered. `result.txt` lists every cover that came or went, and who did it.
- The browser preview lays texts out like a phone: a text in a row keeps its width unless it is told to shrink.
  `shot.js` reports what sticks out of its card (`OVER ITS CARD`). `TEXT=1.35` shows the largest ordinary text size of an iPhone,
  `TEXT=3.1` about the largest there is: then everything still has to be reachable, if only by scrolling. In that preview the green button
  and the glow are missing on the setup steps. That is the browser (two screens with the same gradient), not the app.
- **Do not touch the working folder until `eas build` has printed the build id:** it uploads what is there at that moment.
- **Free builds:** 15 for the iPhone and 15 for Android every calendar month, counted apart (`npx eas account:usage <account>`).
  In December 2026 the iPhone used 9; Android's were used up on the 24th.
- A package that does not belong in the iPhone app gets a twin that never imports it: `googleSignIn.ios.ts`.
- A text that differs on the iPhone: `src/i18n/phoneTexts.ios.ts`. A screen that differs: `<name>.ios.tsx` next to it. A small
  difference: `IPHONE` from `@/config/phone`.
- To prove Android has not changed: build the preview of `main` and of this branch and compare the pictures byte for byte
  (2026-12-23: 51 screens, all equal; the Android config too).

## Order of work

1. **Facts and pictures:** done 2026-12-22.
2. **The app runs on iOS without closing apps:** done 2026-12-23.
3. **Swift:** written 2026-12-23, tested as far as a computer can.
4. **With Geoff's Apple account (next).** In this order: the account ($99 a year); the App IDs with Family Controls and the
   App Group; ask Apple's approval for the app and the three extensions; a development build on Geoff's iPhone and the
   eight points above; TestFlight; products and a RevenueCat key for Apple (`EXPO_PUBLIC_REVENUECAT_IOS_KEY`); App Store
   texts and pictures, and the website.

**Still to answer (Geoff):** which iPhone and iOS he can test on; whether he has or can borrow a Mac; the Apple account
in his own name or a company's.

**Idea, not built, ask first:** a Shortcuts automation "when Instagram is closed → ScreenLimit: pause again". iOS does tell
Shortcuts when an app closes, so the pause would be there at every opening, exactly. The user has to set it up once per phone.

## Log

- 2026-12-22: branch and brief made. The preview tool (`tools/preview`) comes from the branch `proef/a-en-d`.
- 2026-12-22: step 1. Open points settled in Apple's and Expo's documentation; EU data access (iOS 26.4) found; page for
  Geoff made. Nothing built, nothing tried on a device.
- 2026-12-22 and 23: Geoff's go. The shared app on iOS, the Swift side, texts and manual for the iPhone in four languages.
  `main` merged in several times.
- 2026-12-22 to 24: eleven simulator builds, eight of them to the end. They found what no test on a computer did: "Open anyway" waited for our own
  background part, one unreadable key took every cover away, a yes came before iOS was done with it, the setup jumped to step 8
  after choosing a language, and texts stuck out of their card. All fixed, and seen working in the last build. After it only small things
  changed: room for large text, and the texts that follow `main`. Those were checked in the browser preview and by the tests.
