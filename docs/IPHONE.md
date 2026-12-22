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
- Not found in the documentation: whether Apple must approve this second entitlement separately, and how the question to
  the user looks. Geoff can see the first in the Capability Requests tab.

### Settled in step 1 (2026-12-22)

- **Back to the app after the pause.** Apple documents no way to return to a shielded app from a token. In the EU we
  know the bundle id, so "Toch openen" can open well-known apps by their own link (`instagram://`); apps without a known
  link, and everyone without data access: lift the shield and say "Je kunt nu terug naar Instagram". Whether iOS shows its
  small "back" link at the top left after `openParentalControlsApp` is not documented: real iPhone.
- **A pause per opening does not exist here.** Nothing tells us an app was opened; the shield is simply there until we lift it, and
  after "Toch openen" we choose when it returns. Plan: after a set number of minutes of use (an event), and at the latest
  when a 15-minute schedule ends. Closing and reopening within that time gives no new pause. How exact events
  are is a real-iPhone question.
- **Testing without a Mac.** The simulator build needs no Apple account
  ([Expo](https://docs.expo.dev/build-reference/simulators/)); it proves that the Swift compiles, not that blocking works. For a real iPhone,
  EAS internal distribution uses ad hoc profiles, and those need Apple's approval for the app and every extension
  (`xcode/configuring-family-controls`). Before approval only *development* profiles work. EAS's build code
  (`@expo/build-tools`, `resolveDistributionType`) does recognize a development profile, so hand-made development
  profiles through `credentials.json` may work without a Mac. **Read in the code, not tried**; the
  react-native-device-activity README says it cannot be done. Safest plan: ask for approval early.
- **Asking for approval.** Per identifier: Identifiers → the App ID → tab Capability Requests → Request. Only the Account Holder can.
  Apple gives no waiting time. Identifiers: `com.getscreenlimit.app` and, each with that in front, `.ActivityMonitor`,
  `.ShieldAction`, `.ShieldConfiguration`, `.ActivityReport`.
- **Library or own code: our own Swift module** with extensions through `@bacons/apple-targets` (Expo 53 and up; knows the
  shield and monitor extensions). react-native-device-activity is still at 0.6.1 (2026-02-19), from before iOS 26.4, and its README
  mentions neither the new buttons nor EU data access. Use it as an example, not as a dependency.
- **Xcode and Expo.** `openParentalControlsApp` needs the iOS 26.5 SDK. Expo's images: SDK 53 gets Xcode 16.4 by
  default, SDK 57 gets Xcode 26.6. An Expo upgrade also touches Android, so it belongs on `main`, planned with the other
  conversation, not here. Until then: try the image `macos-tahoe-26.5-xcode-26.6` with SDK 53; not proven. The Xcode 27 images need the
  UIKit scene life cycle, which Expo offers from SDK 57.
- **Which iPhones: iOS 26.5 and up (proposal, Geoff decides).** One version with the full pause and, in the EU, the numbers.
  Apple's last figures (June 7, 2026): 79 % of iPhones on iOS 26, 14 % on iOS 18
  ([Apple](https://developer.apple.com/support/app-store/)). That counts all of iOS 26, not 26.5, and there is no newer figure since
  iOS 27 came out in September. Older versions would need a second, poorer pause.
- **Site block.** The shield covers Safari and browsers that report their web use to Screen Time (`STWebpageController`). The
  separate web filter takes at most 50 sites and switches off private browsing in Safari. Which other browsers take part: real iPhone.
- **Under 18.** With a child account in Family Sharing a parent has to approve, not the user. Apple's pages do not say what
  someone of 13 to 17 without that sees: test it.
- **The App Store shows the seller.** An individual account shows Geoff's own legal name; an organization needs a legal entity and a
  D-U-N-S number. EU trader rules also put an address, phone number and email address on the store page.

**Only a real iPhone can show:** whether `openParentalControlsApp` works well (no field reports found), the back link,
how exact events are, which browsers follow, the EU question, and memory limits of the extensions.

## What that means per feature

Corrected in step 1. "EU data" = the extra permission above; the other column is for everyone without it.

| Feature | On the iPhone | Without EU data |
|---|---|---|
| Pause | The shield names the app and invites; its button opens ScreenLimit for the 8 seconds with a fact; "Toch openen" lifts the shield and opens the app. Returns after a set time of use, not at every opening | The same, but the user goes back to the app themselves |
| Scroll limit | Scroll distance cannot be measured. 15 minutes of use since the last pause, through an event | Same |
| App limit, Daily limit | An event at the limit, then the shield with the longer pause (16 s) | Same |
| App block, Focus | A shield with a schedule. Under 15 minutes: start a 15-minute schedule in the past so it ends on time (to prove in step 3) | Same |
| Strict mode | Only our own rules inside the app. Withdrawing the permission in Settings always works | Same |
| Site block | Web domains, Safari first | Same |
| Screen time, years, week | Real minutes and pickups per app, in our own screens | Ask for the daily average; numbers only through a report extension, and that can wait |
| Lists of chosen apps | Names from Apple's data; icons through Apple's own label for a token (a small native view) | Names and icons only through that label |
| Widgets | WidgetKit, and Focus as a control | Focus only, no minutes |
| "ScreenLimit is off" | The permission status, including "another app now has the data". No battery settings, no brands | The permission status |
| Payments | RevenueCat with its own `appl_` key, products in App Store Connect | Same |

## Order of work

1. **Facts and pictures (done 2026-12-22, waiting for Geoff's go).** Settle the open points and correct the tables. Then make one page for Geoff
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
- 2026-12-22: step 1. Open points settled in Apple's and Expo's documentation; EU data access (iOS 26.4) found; page for
  Geoff made. Nothing built, nothing tried on a device.
