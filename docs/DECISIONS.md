> **Dit is de geschiedenis van ScreenLimit, tot en met 2026-12-28.** Sinds 2026-12-29 is Turtle Mode een eigen app; wat daarvoor geldt staat in
> `TURTLE.md`. Dit bestand legt alleen nog uit waarom oudere code is zoals hij is.

# Product decisions

Decisions Geoff made after using the first build. Where these conflict with
SPEC.md, **these win**. Newest first.

---

## 2026-12-25 — No more meters scrolled

Geoff: "haal meters gescrolled uit de hele app, het heeft niet echt een functie en is verwarrend". Gone from Today, the pause,
Insights, the settings, the manual, the site and the store pictures. The measuring itself stays in the background: it is how
the Scroll limit tells scrolling from watching a video. So the privacy text and the accessibility declaration still name it.

## 2026-12-25 — No more "do you feel better?"

Geoff: "voel je je beter dan toen je begon moet helemaal uit de app, en gewoon tijd en app open". The Scroll limit's pause has
the same card as every pause, day and night: minutes and opens today. The question, its answers and "afterwards you felt
worse" in Insights are gone (the empty database column stays, so no migration). Late in the evening the line under the title
says how much sleep is left if you stop now. He also confirmed: no emergency button on gambling and adult sites.

## 2026-12-25 — Four fixed pause screens, and an emergency button on all of them

Geoff, after seeing the one screen: each function may have its own screen, "ik wil alleen niet dat de schermen wisselen"; no
green ring but "gewoon het schild"; "en een noodknop bij alle schermen 1x per dag". This refines the entry below: the layout
stays one, the shield gets a fixed look per kind.

- **Violet:** opening an app. **Green:** Scroll limit, day and night. **Blue:** Focus, App block, "Done for today", own blocked
  sites. **Violet with a lock:** Strict mode, gambling and adult sites. The feature's name stands under the app's name.
- **Emergency open:** top right on every pause (`EmergencyOpen`), hold 3 seconds, ten minutes without a pause. Once a calendar
  day for all apps together; this replaces three times a week in Strict mode.
- **Not on gambling and adult sites** (Claude's choice, told to Geoff): it would undo the lock and the friend's key in the
  weak moment they are for. "Talk to someone" is there instead.

## 2026-12-25 — One pause screen, and never two right after each other

Geoff, testing on his phone: "ik wil maar 1 pauzescherm, waarom zie ik er meerdere?" There were seven: each kind of pause had
grown its own look (a shield, a ring with a small shield, a green ring, an amber one, a big lock with an opening scene, a
page of its own for sites). He is right: someone who sees a new screen wonders what is wrong with their phone.

- **One screen for all of them** (`src/components/PauseLayout.tsx`): whose pause it is, a title, one line that says why it is
  there, the shield, at most one card, and the choices. Everything in the same place; only the words differ. It replaces
  SP1–SP3, BS1–BS3 and BS7's own page, DS1's ring, and the opening scene of Strict mode.
- **One shield** (`src/components/PauseShield.tsx`): it closes over the app like doors, then breathes with the seconds in it.
  Where an app stays closed (Strict mode, gambling and adult sites) it has a lock in it instead.
- **One card:** minutes and opens today; on the Scroll limit the question how you feel, or late in the evening with an alarm
  set the sleep you get if you stop now; on a strict block how long it still takes. Questions of Strict mode ("Open earlier?",
  "Emergency open") come in a sheet over the pause.
- **The same buttons:** the Scroll limit now says "Do something else" too, not "Stop scrolling" or "Good night". What dimming
  does stands on the button itself: "5 more minutes, screen dims".
- **The setting "Pause style" and its pictures are gone from the code** (it was off since 2026-12-05).
- **Never two right after each other.** With one minute left of an App limit, the limit's pause came a minute after the pause
  on opening; the same after "5 more minutes". A limit now waits until five minutes after the last pause
  (`QUIET_AFTER_PAUSE_MS`). A block still begins on the minute.
- **No pause that waits for later.** With the Accessibility Service off and "Display over other apps" off, Android refuses our
  screen without saying so. That pause used to stand waiting the next time ScreenLimit was opened, and counted as answered.
  Now nothing is shown and nothing is counted (`mayComeUp` in the watcher).

## 2026-12-24 — The setup asks for two switches; notifications come later

Geoff: "de permissions in de onboarding naar 2 … En de meldingen dan later bij een slim moment vragen met een pop up van onder".

- **Two in the setup:** usage access (step 1, "your week is already on your phone") and the Accessibility Service (step 8).
- **"Show on top of other apps" is only for the backup.** An app with a connected accessibility service may open its own
  screen, so the pause comes up without it. Whoever says "Not now" to that service gets a short sheet, "It works without it,
  too", that asks for this one; "Later" always works. **Still to be proven on Geoff's phone** (TESTING.md 1.9): if the pause
  stays away with it off, it comes back as a third switch.
- **The price of that:** when Android switches the service off, the backup only takes over for people who allowed "on top"
  themselves. Settings → Permissions offers it, and the notification that ScreenLimit was switched off tells the rest.
- **Notifications:** a sheet from below on Today, once, the first time back in ScreenLimit after a pause really came up
  (`src/lib/askNotifications.ts`). It shows the very nudge people would get at 80%, about their own app. "Not now" is final;
  Settings → Permissions still has the switch. A no in Android's own question no longer opens its settings page.
- ScreenLimit now also comes back by itself after usage access and "on top" (`SettingsLauncher.comeBackWhen`). Android may
  refuse, so the texts also say to tap back.

## 2026-12-24 — "Done for today", the third button on a pause; facts move to Insights

Geoff: "ik zag in de pause scherm weer feitjes dit was niet de bedoeling toch. En we hadden laatst een leuke 3e balk bedacht
paars". Both come from the trial conversation of 2026-12-21 and 22.

- **No fact on a pause any more,** neither the pause nor the Scroll limit pause: a pause is for breathing and choosing. Under
  the shield only today's minutes and opens stay. One fact a day is at the bottom of Insights, also in the free version, and
  all of them are in the Awareness library. Think first (off in this build) keeps its fact.
- **"Done for today"** (NL Vandaag niet meer, DE Heute nicht mehr, FR Fini pour aujourd’hui), purple, on both pauses: that one
  app is closed until 06:00. Not until midnight, or a late night would open everything again.
- It is a block for one app (`src/lib/doneForToday.ts`), so it survives a restart and works while ScreenLimit is closed.
  "Open anyway" still gives ten minutes (rule 5 in CLAUDE.md). Free too, for the free app.
- **A slip of the thumb must not cost the evening:** the next pause offers "Tapped by mistake? Undo" for two minutes, and
  Blocks → App block has "Open again" all day. On the widget the app counts as used up.
- Not on a blocked website and not inside a Focus or a block, where the app is closed already.
- On short phones the picture on both pauses is smaller, so the three buttons and the numbers fit together. The line about
  the dimming screen now sits right under "5 more minutes", the button it is about.

## 2026-12-24 — One widget: the time left per app, with Focus under it

Geoff, after six examples (https://claude.ai/artifact/McivrsSXmksNLUNYG59RYu): "Alles in 1 widget word het" and "als je focus
doet komt er een groen balkje met hoelang nog".

- **Top:** a ring per app with an App limit that runs empty, four at most, the ones that took most first; the shield adds them
  up. Green, amber from 80% (the same line as the heads-up), gray when used up. Free: the free app. In the morning, before the
  first of them is opened, it says what was kept yesterday, so "20 minutes left" does not read as time to use up.
- **Bottom:** Focus with 15, 30, 60 minutes and 2 hours. While a Focus runs, a green bar runs empty with "24 min left".
- **When it changes:** when you leave one of your apps, at the latest every half hour (Android's own limit), and every minute
  while a Focus runs and the home screen is in front (`WidgetClock.kt`, off otherwise, so it costs no battery).
- It keeps Android's widget name `Focus`: one already on a home screen turns into this one. **Total screen time** stays as the
  second choice in Settings → Home-screen widgets.
- **Its own step in the setup,** after the switches and only when there is a limit to show: a picture of your own home screen
  with the real widget, and one button.
- **"How ScreenLimit helps"** shows its three examples at once. It played them one after the other, which took too long, and
  it could show a loose letter: the first letter of an app without a known icon, for example one that is no longer on the
  phone but still in Android's log. Such an app is now never picked for a picture.

## 2026-12-24 — The widget says "Total screen time"

Geoff, testing on his phone: "de widget is goed maar ipv whole pfone zet total screen time".

- **"Total screen time" with "Today" under it** replaces "Screen time / Whole phone · today" (NL Totale schermtijd, DE Gesamte
  Bildschirmzeit, FR Temps d’écran total): on the widget, in Android's widget list with its picture, in Settings, at the end
  of setup and in the manual. It still counts every app together, and Settings and the manual say so.
- **On a narrow widget the name goes above the number,** where it fits on one line; next to the shield it was cut off.
- **Found while checking:** the big number, the days under "Your week" and the last line with a large system font didn't
  always fit. They do now, in four languages (text on the widget grows with the system font up to 20%). A large difference
  reads "5h 13m under your usual day" instead of "313 min".
- **The Focus widget follows the same rules** (`src/widgets/text.tsx`): German "2 Std." broke in two on a narrow widget, and
  the line under "Focus until 17:30" was cut off.

## 2026-12-24 — Named by AI assistants: no ads now, a facts page instead

Geoff asked how ScreenLimit can show up in ads in ChatGPT, Gemini and other assistants, "of gewoon organisch genoemd
worden". The research, with sources, the plan and the monthly check: `docs/seo/AI-VERMELDINGEN.md`.

- **No ads for now.** In the Netherlands only ChatGPT sells them, a click costs about ten times what a download brings in,
  and an ad does not make an assistant recommend the app. Measuring installs would take a tracker in the app.
- **Organic:** lists of the best apps, YouTube, Reddit and Google Play reviews. The Friday press task now looks for authors
  of such lists first.
- **The name existed before.** A parental-control program called ScreenLimit closed in 2019 and still has a Wikipedia page,
  and Google Play has "ScreenLimit: Kids Mode & Timer". No trademark "ScreenLimit" in TMview that day. We keep the name
  and always write it in full, "ScreenLimit: Screen Time Guard", at first mention.
- **The site says which one we are:** the page /about (facts, prices, data, logo files, "Not the older ScreenLimit"), linked
  in every footer, and `website/src/lib/schema.ts`, the one place for what search engines read about the app.
  `npm run seo:check` fails when a page describes the app without its full name.

## 2026-12-24 — The 7-day plan by email is gone too, and the app asks for no email address

Geoff, asked whether the free 7-day plan on the website could stay: "Nee haal het weg en ook in de app".

- **Website:** /plan and /plan/start are gone, with every link to them (homepage, footer, articles, comparisons, tool) and
  their confirmation mail. Old links answer 301 to the guide about the same thing, `/blog/how-to-stop-doomscrolling`, in
  the visitor's language (`MOVED` in `website/worker/index.js`). The waitlist is the only place that asks for an address.
- **App:** the card "One short tip a week?" is gone, with its screen texts, service and switch. It came from the challenge,
  and nobody writes such a weekly tip, so it promised something that did not come.
- **What the app still sends:** purchases (Google Play, RevenueCat), the anonymous number for invites, and a school address
  only from someone who asks for the student price. Google's data form and the privacy page say the same.

## 2026-12-23 — The 7-day challenge is gone

Geoff: "Dan moet ook de 7day trail dingen eruit dat hij je meeneemt de eerste 7 dagen." The trial is a month now, and
three of the six days put forward something that is free, so a program for the first week no longer fits. It also makes
the app calmer: some people found it a bit messy.

- **Gone:** the challenge screen, its card on Today, the check-ins on day 1, 3 and 7, the button under Premium, the manual
  article, and the homepage section with its pictures. 72 texts left the app.
- **After buying** people are back where they were, with one message: until when it is free, and that a reminder comes
  (`welcomeToPremium`). The reminder two days before the trial ends stays.
- **The review card of Google Play** still comes once, after a week of use, on Today. The second moment, after a good
  challenge week, is gone.
- **The email card "One short tip a week?"** moved under the weekly report; it only showed on the challenge's last day.
  (Gone on 2026-12-24, see above.)
- A phone that still had a challenge drops its waiting check-ins once (`dropChallenge`); a tap on one already shown opens
  Insights.
- **Notifications are named for what they are.** The check-ins were the challenge's, and setup promised an evening reminder
  that never existed. Now: a limit almost up, your week ready, and Android switching ScreenLimit off. Sunday's message no
  longer says "ready to share", because sharing is Premium.
- **The reminder before the first payment can really arrive.** Without notifications it never would, while the paywall
  promises it: so a trial that starts without them asks for them (`welcomeToPremium`, `allowTrialReminder`), and the plan
  screen says so during the trial. Unexpected costs are the first complaint about apps like ours.
- **Not touched then:** the free 7-day reset plan by email on the website (/plan). Gone on 2026-12-24, see above.

Replaces C3 of 2026-10-03 and the challenge parts of 2026-09-24.

## 2026-12-23 — One app free with nothing cut short; four things are Premium

Geoff: "Moeten mensen niet zelf kunnen bepalen wanneer Scroll limit ingrijpt?", then "Wat vind je van het idee dat de
hele app gratis zou zijn voor 1 app? En premium gewoon voor meerdere apps?" and "Weekanalyse is premium". There were
eight locks in the app, most of them halves (30 minutes of Focus, one block, a fixed 15 minutes). Now:

- **Free: one app of your choice, whole.** Its pause, App limit, Scroll limit with your own times and dimming, as many
  App blocks as you like and Focus up to 4 hours. Gambling and adult sites stay free for everyone.
- **Premium: every app, Strict mode, Site block for your own sites, and the full weekly report** with sharing and all time
  back. Strict mode stays Premium because whoever really wants to stop themselves pays for it soonest (one sec and AppBlock
  charge for it too).
- **The week's analysis is Premium, its result is free** (Geoff: "Weekanalyse is premium"). Insights showed free and
  Premium the same screen. Now free sees the time back and each day next to "before"; when the pull is strongest, urges
  resisted, long scrolls, the tip and the report sit behind one card (`MoreInYourWeek`, also under the weekly report).
  On Today, "Where your time went" shows free users today; the week and the month per app come with Premium.
  Free shares nothing.
- **A function is whole in free or whole in Premium, never half.** Test every new lock against this.
- **A block or a Focus closes the free app only** (`activeSchedules`). Before this, one free block could close every app on
  the phone, which made "one app" untrue. Other apps in a block stay in it and wait for Premium; a block without the free
  app rests. Choosing another free app takes the blocks along (`followFreeApp`).
- A template adds its groups of apps only with Premium: on the free version nobody would see them, and they would start
  closing by surprise once Premium begins.
- The paywall and the diamond show the same four lines (`src/components/premiumPoints.ts`), with the timeline of the free
  month under them. The "something new every day" grid left the paywall: half of it is free now.
- Dimming after "5 more minutes" is free now too, and on by default as it was for Premium. The first Scroll limit pause
  says so under that button (`willDim`), only when the screen really will dim: nobody should think their phone is broken.
  From the second pause on, the line about longer pauses takes its place. One explanation at a time.
- A number and its unit stay on one line in every language (`keepUnits` in `src/i18n`), and numbers in narrow tiles are sized
  to the room there is (`sizeToFit`). German and French write "1 h 12 min", which broke the pause and cut the picture
  people share.
- The phone pictures on the website and in the Play Store are made from the app itself, in four languages, with
  `tools/preview/site-shots.js`. The site still showed Feed filter, the old slogan and "No limit of 3"; the store showed
  drawings of an older Today and Week, with "Let go". The store composition and headlines (Geoff's choice, "Drieluik 5")
  are unchanged, and it shows first letters instead of other companies' logos.
- What is free is written down once, in `docs/brand/BRAND.md` ("Free and Premium"); the scheduled tasks read it there.

Replaces the free limits of 2026-12-22 (below) and the fixed 15 minutes of 2026-12-19.

## 2026-12-22 — Free is one app, and the first month of the yearly plan is free

Geoff asked whether to drop the free version and give the first month free with a subscription. Numbers from
RevenueCat's 2026 report: 10.7% of downloads buy in apps without a free version against 2.1% with one; trials of
17 to 32 days turn into a payment for 42.5%, 5 to 9 days for 37.4%. That report only holds apps that already earn.
For a new app without reviews he chose the middle way ("Ja bouw de middenweg"):

- **Free is one app instead of three** (`FREE_LIMITS.scrollApps`): its pause, App limit and the Scroll limit at 15
  minutes, plus one scheduled block (any apps) and Focus up to 30 minutes. People pick the app themselves
  (Settings → Your apps, `freeApp`); until then it is the one they used most. The other chosen apps rest and come
  back by themselves with Premium. Today says once which app is free, because silence would look like a broken app.
- **The free trial is the first month of the yearly plan** (yearly and student), 30 days in Play Console
  (`docs/PREMIUM-SETUP.md`). The app shows whatever length Google Play really offers.
- **The 7-day challenge is only the first week now**, apart from the trial. The reminder two days before the first
  payment follows the store and not the challenge (`src/lib/trial.ts`), so starting a new challenge can never lose
  it. It never comes at night, and it names the price that was really bought (students saw the full price).
- Whoever had Premium before is not promised a free month again on Today.
- In German and French a resting app was called "paused", the opposite of what it is: now "Ruht" and "Au repos".

Later, at about 1,000 downloads and a 4.5 score, new customers can get the version without a free tier as a test;
whoever has the free version keeps it.

## 2026-12-22 — "Paused" only means the pause

"Op pauze" stood for two opposite things: an app that rests, and ScreenLimit being broken. When Android has
switched it off, the app now says "ScreenLimit staat uit" (pill "Staat uit"), and on the backup "ScreenLimit
werkt nu iets trager" (pill "Trager"). Strict mode started by hand no longer calls itself "Strict mode · strikt".

## 2026-12-21 — Audit: one visit, honest numbers, no silent gaps

Geoff: "Ik wil dat je de hele app afgaat op fouten. Doe allerlei dode-hoek-testen. En fix dit."
A make-believe phone (`src/lib/__tests__/phone.test.ts`) now plays whole evenings against the real
detection code. What changed, and the choices behind it:

- **One visit.** Opening an app is decided once. Back in it within a minute is the same visit (no new
  pause, the Scroll limit keeps counting); later it is a new opening. Moving around in the app, our
  own screens and system dialogs never start a new one. (`SAME_VISIT_MS`)
- **Blocks begin while you are in the app.** At 23:00 sharp, not only at the next opening.
- **"Open anyway" inside Focus, an App block or Site block lasts 10 minutes,** then the block is back;
  the button says so ("Open anyway · 10 min"). A plain pause has no timer.
- **Half hours** in App block (22:30), and every time follows the phone's own clock (AM/PM or 24 h).
- **"No limit" for one app** (✕ in App limit). Its minutes no longer use up the limits of the others.
- **A strict rule cannot be loosened by saving twice.** A change is compared with the stored rule.
- **Days are kept on the phone.** Android forgets its usage log after about a week, so "time back
  since the start", the month and the value screen stopped growing. Finished days now go in the
  `day_usage` table (migration 6), included in "Export my data" and "Delete everything".
- **Time back counts full days with ScreenLimit only,** days without data are not days of 0 minutes,
  and half a day is never compared with a whole one.
- **Detection switched off is said out loud:** a notification from Android itself, a card on Today, and
  after "Open settings" ScreenLimit comes back by itself. Android 9 reads its permissions again.
- **Never paused:** banks, payment, DigiD/itsme and authenticator apps, next to calls, texts and maps.
- **Words.** "Let go" is "not opened"; Focus's button is "Start Focus". Evening mode and Haptics moved
  from Settings into Your pause.
- **Both choices always in view** on the pause and the Scroll limit pause, also on a small phone.
- **Insights is about one week:** the seven full days in its title, the same as the week report. The
  pauses counted today too and the Scroll limit card began again every Monday, so two screens gave
  two percentages. Only on the very first day does it show today. (`insightsDays`)
- **Years only after four full days.** "4.7 years back by 80" from two days was a guess; until then the
  time a day is shown. (`yearsAtPace`)
- **Unsaved changes are never lost:** going back from a settings screen asks "Save your changes?".
- **Minutes are never "40m" in German or French,** where that reads as meters: "40 min".

**Proposal, not decided yet:** one tab "Rules" with three steps, Pause → Limit → Block, Strict as a
switch instead of a feature, and a shorter Today. Clickable: https://claude.ai/artifact/Vwyc7MPnKEBksv2NEiAbcW
Geoff then asked for one with the simplicity of Apple, "het werkt gewoon goed" (option D): one screen
with the time left today, one slider per app or website (closed … free), Focus now or at set times,
and pause, Scroll limit and nudges without any setup. Clickable: https://claude.ai/artifact/K7zA4gCnp3t726hESedzyS
Advice: D in front, A behind the gear as "Set everything yourself".

## 2026-12-21 — Feed block and Detox Together removed for good

Geoff: "Haal ze er allebei helemaal uit de code." Both were already off in v1, but traces still
showed up. Removed everywhere: the app screens, services, store and settings, the native feed
detection (FeedFilterReader, the onFeedView event), the feed_skips table (dropped by database
migration 5), the manual articles, the Premium lists, 206 translations per language, the
website's Detox API, invite pages, D1 migration and nightly cron, the home and privacy sections
and their screenshots, and the docs. The accessibility service now reads window content only
for a browser's address bar (Site block). Older entries below that describe them are history.

## 2026-12-20 — Two English slogans, never together

Main slogan "Take back your life.", second slogan "Less scrolling. More living." They are never
used together (same line, heading, slide, caption block or video ending). App welcome and website
hero: main slogan. Website closing section, blog heading and the shared week image: second slogan.
Carousel CTA and video endings: main slogan. Dutch, German and French keep their one slogan.

## 2026-12-19 — English slogan: "Less scrolling. More living." + "Take back your life." (replaced, see above)

Later the same day Geoff combined the two: the slogan is "Less scrolling. More living.", with the
call "Take back your life." under it (together: "Less scrolling. More living. Take back your
life."). App welcome: the slogan as heading, the call under it (English only). Website: hero is the
slogan, the closing section is the call. Carousel CTA and video endings use both.

## 2026-12-19 — English slogan: "Take back your life." (replaced the same day, see above)

Geoff chose "Take back your life." as the English slogan (replacing "Use your phone. Don't let it
use you."), after hearing the downsides (generic, a heavier tone). Dutch, German and French keep
their own slogans. Changed in the app (welcome, shared week image), the website, the brand and
blog guides, the scheduled tasks and the carousel CTA.

## 2026-12-19 — Paywall for people who already have Premium

Someone with an active `premium` entitlement no longer sees plans to buy. The paywall shows
"You're on Premium", the current plan and "Manage subscription" (Google Play subscriptions).
Monthly subscribers can switch to yearly: the yearly base plan replaces the monthly one in
`screenlimit_premium` (product change with time proration), so a second subscription never
starts. Lifetime owners see no subscriptions at all. Rules: `src/lib/billingPlans.ts`.

## 2026-12-19 — One pause per opening, then the Scroll limit (free)

Geoff: the pause before an app comes once, with no time to choose, and the Scroll limit takes
over. The Scroll limit is free for everyone at 15 minutes, day and evening alike; Premium chooses
its own times (evening 5, 10 or 15) and dimming. "Let it go" is now "Do something else" (NL Iets
anders doen, DE Was anderes machen, FR Faire autre chose).
- The pause screen: "Do something else" or "Open anyway" (hold to open on Firm). No 5/10/15 picker
  and no "Still in …?" check-in any more.
- Moving inside the app you are in never brings the opening pause back; leaving and coming back
  later does.
- Limits that run out inside the app still bring the longer pause (2026-12-18 rule stays).
Replaces the "Open for …" parts of 2026-12-18.

## 2026-12-18 — One priority rule: block, then limit, then pause

Geoff: features must not get in each other's way, and the Scroll limit has to count. The app
now follows one rule: **a block goes before a limit, a limit goes before a pause, and you never
get two in a row.**
- The "Open for …" choices never go past the Scroll limit (evening limit 8 → 5 or 8 min).
- At the end of a chosen time, still scrolling: the Scroll limit pause comes just before the
  "Still in …?" notification and replaces it.
- An App limit or Daily limit that runs out while the app is open brings the longer pause right
  away, also inside a chosen time (`src/lib/limits.ts`, `src/services/limits.ts`).
- One "5 more minutes": with the Scroll limit on, the notification's snooze plans nothing more.
- The pause style "Strict" is now "Firm" (NL Stevig, DE Fest, FR Ferme), so it is never mixed up
  with Strict mode. Manual: "How your features work together".
Replaces the rule of 2026-10-13 that a chosen time holds off the Scroll limit.
- Late in the evening the Scroll limit is 10 minutes by default, with 5 or 10 to choose (the 8 is gone),
  so the "Open for …" choices stay the standard 5 and 10.

## 2026-12-15 — Social media in English, posted automatically
Geoff: all social media uploads and everything made for them are in English. Instagram
(@screenlimit_appblocker) is connected to Buffer; a scheduled task makes a carousel (19:00) and a
Story (12:30) every day and schedules them without review. Rules, fixed English copy and channel
ids: `docs/brand/BRAND.md` ("Social media"). The first post (Dutch, Dec 15) was a test.

## 2026-12-14 — "ScreenLimit: Screen Time Guard"
Geoff: "a short pause before you open an app" doesn't say what the app is; do it like Opal
("Opal: Screen Time Control", "Focus, App Blocker & Timer"). Name everywhere: **ScreenLimit:
Screen Time Guard** (Guard fits the shield; "Control" is Opal's and ScreenZen's, and too long:
the Play Store allows 30 characters). Line 2: **Block apps, Scroll limit & Focus** (per language).
The slogans stay for the feeling. Play Store name and short description, feature graphics,
website titles and hero, the carousel's last slide, the brand guide and the content tasks.
"App blocker" moved from the store title to the descriptions.

## 2026-12-14 — All content in Aurora Glass, never Dawn again

A content carousel came out in the old Dawn style (light lilac and peach, violet
headings, a moon as logo), because CLAUDE.md still described Dawn. Geoff: this must
never happen again. Aurora Glass (2026-09-23) is the only style for the app, the
website, store images and every piece of content. CLAUDE.md now describes Aurora
Glass; `docs/brand/BRAND.md` is the brand guide for content, with logo files and an
example slide online at https://getscreenlimit.com/brand/ (made by
`website/scripts/brand-assets.py`). The daily content task checks every slide
against it before delivering.

---
## 2026-12-14 — The rest of the old look removed
Same day, Geoff: remove everything that still belongs to the old palette and the figure 8.
Deleted the `design/` archive (Dawn screens and the figure-8 canvas) and rewrote the Dawn and
figure-8 parts of `README.md` and `SPEC.md`, so no file in the repo describes the old look any
more. The brand guide stays `docs/brand/BRAND.md`.

## 2026-12-13 — One set of feature names, in English everywhere
Geoff: name everything along the lines of "Scroll limit, Feed limit, App limit" to avoid
confusion. Two words, so the name says what it does: **limit** = up to an amount, **block** =
closed. Pause · Daily limit · App limit (was App timers) · Scroll limit (was Doomscroll limit)
· App block (the scheduled blocks; the Blocks tab keeps its name and holds App block, Apps and
Site block) · Feed block (was Feed filter, still off in v1) · Site block (was Websites) ·
Strict mode · Focus. Not "Feed limit": the Feed block closes Reels outright, a limit would
promise minutes. The names are English in all four languages (like a brand name), the
sentences around them stay in each language. One exception: the Dutch pause stays "Pauze",
because "Pause" reads as a spelling mistake in Dutch. Search words on the website (URLs such
as /features/app-timers, keywords like "app timer android") stay, because that is what people
type. Changed in the app, Android texts, manual, website, store text and all store and
website screenshots.

## 2026-12-13 — Student price only after a school-email code
Geoff: the tick box ("I'm a student") was open to anyone. Now the app asks for a school
address; the website (`/api/student`) mails a 6-digit code through Brevo and returns a signed
ticket (a keyed hash of the address, signed with the code, no database). A code never
expires (Geoff: some school mail arrives hours late); the phone keeps the pending ticket and
address until the code is typed in, also when the app is closed. One school address unlocks
the student price once (Geoff): with the `STUDENT_DB` D1 binding the Worker keeps the keyed hash
of each confirmed address; a second phone gets "used" before any mail goes out. A code alone
can't be passed on (it only works with the ticket on the phone that asked); the real way round
was a student forwarding new codes to friends, and that is what the hash stops. A student who
bought on one phone restores the purchase on the next one. Right code → the app remembers
the date and shows the student plan. Gmail, Hotmail, Outlook, Yahoo, iCloud and other personal
providers are refused in the app and on the server. Schools: the open Hipo list (~10,000
universities) plus Dutch and Belgian hogescholen and MBO colleges it misses, and academic
endings (.edu, .ac.uk, …); subdomains match (student.uva.nl → uva.nl). The address is never
stored. Rate limit: the Worker's 5 posts a minute per visitor. Checked once, not every year:
Google Play can't raise one person's subscription price, and a prepaid plan would lose the
free week. Rejected: SheerID (quote-only, too costly now) and UNiDAYS / Student Beans
(commission, built for web shops).

## 2026-12-13 — No separate US version; English follows the phone
Geoff asked whether a US-English version with dollars is needed. No: Google Play shows every
price in the buyer's own currency (the paywall uses the store's price), and the English text
already serves everyone. What did change, so the US, Canada, the UK, Ireland and Australia
work well from day one: help lines there (988 Lifeline, 1-800-GAMBLER, 9-8-8, Samaritans,
GamCare, GAMSTOP, Lifeline, Gambling Help Online, BetStop; English with an unknown country
shows the US and UK ones); the clock and units follow the phone's country, not the language
(Geoff: "alleen als ze die metrics gebruiken in dat land"): 9:30 PM only in a 12-hour country
(US, CA, AU, NZ, IN, …) on a phone set to 12 hours, in English; feet and miles only in the
US; American dates only on an American phone. English in the Netherlands or the UK stays
24 hours and meters; American spelling in the few places that
were British (Battery "optimisation" stays: it is the name of the Android menu). English is
American English everywhere: app, website, manual and the en-US store listing; the English
site shows the US dollar prices next to the euro ones. Advice:
launch in the EU, CH, UK, IE, US, CA and AU at once, with round dollar prices set by hand.

## 2026-12-13 — Lifetime as a launch offer, help lines abroad, whole-phone widget
1. **Lifetime is always for sale; around launch it is a temporary offer** (Geoff):
   €59.99 instead of the regular €119.99, shown as "−50%" with "Launch offer · later
   €119.99" on the paywall and the website. Competitors ask $90–$400 for lifetime
   (one sec $99.99, Jomo $99.99, AppBlock about $89.99, Opal $299+). We show the
   later price, not a struck-out "was" price: €119.99 was never charged, and EU price
   rules (Omnibus) only allow a "was" price that really applied in the last 30 days.
   When the offer ends: Play Console price to €119.99 and `LIFETIME_OFFER = false`.
2. **Help lines for German and French speakers.** Check dein Spiel, OASIS and
   TelefonSeelsorge (DE), TelefonSeelsorge 142 (AT), Die Dargebotene Hand 143 (CH),
   Joueurs Info Service, the voluntary gambling ban and SOS Amitié (FR), Télé-Accueil
   107 (French-speaking BE). The sheet shows the phone's own country when we have
   lines for it, else the countries of the app language. All addresses checked
   2026-12-13.
3. **The screen-time widget says "Whole phone · today"**, in the widget, in the
   widget list (localized Android labels) and in Settings: every app together as
   Android measures it, against the average of the last 7 days. Setup ends with
   "Put your screen time on your home screen?" (Android only, with usage access).

## 2026-12-13 — German and French, written for those readers; widgets; no Nacht-meter

- **German and French** (Geoff: "geen vertaling maar zelfstandig geschreven"). The whole app
  (1608 texts, 36 facts, the manual for everything that ships, the Android accessibility text),
  the Play Store page (texts with their own search words, 8 screenshots, feature graphic) and the
  website's homepage, waitlist pages, key page and manual (/de/, /fr/) exist in German (*du*) and
  French (*tu*). Slogans: "Weniger Bildschirm. Mehr Leben." and "Moins d’écran. Plus de vie."
  The phone's language picks it; Settings → Language and the welcome screen offer all four.
  Prices read 39,99 € in both. Privacy, terms, blog and the other pages stay English for now;
  links from German and French go there.
- **Share images** (og-en/nl/de/fr.png) are new, in the Play Store style; the old ones still had
  the old slogan and an Instagram logo.
- **Nacht-meter:** not built (Geoff: "word teveel").
- **Focus widget (W5) built.** "ScreenLimit Focus" on the home screen: the shield and four times
  (15, 30, 60 min, 2 h). A tap opens screenlimit://focus?minutes=N, which starts the Focus and
  shows Today; over 30 minutes without Premium opens the paywall. While a Focus runs the widget is
  green with "Focus until 10:47". People add it from Today ("Put Focus on your home screen":
  Android's own dialog) or by long-pressing the home screen → Widgets. Android never adds one by
  itself. Built with react-native-android-widget 0.17.2 (the last version for Expo 53).
  The other widget ideas (W1–W4, W6–W8) stay on the canvas.
- **Screen-time widget built** ("ScreenLimit Screen time"): the shield and today's screen time
  against the usual day (average of the last complete days), green under it, amber over it.
  Two looks, picked in Settings → Home-screen widgets: "One number" (ST1, the default) and
  "Your week" (ST2, bars; a widget narrower than four cells shows the number). Numbers come from
  Android's log: stored by the app on every refresh, read fresh by the widget every ~30 minutes.

## 2026-12-12 — Free users see the top of their week; the website shows today's app

- **Week report teaser.** Free users open "Your week" too: they see the headline (time won back,
  or time a day) and their top app. The trend, where all the time went, opens a day, the hardest
  hour, pauses, timers and years sit behind one card: "See your full week with Premium". Sharing
  the image stays Premium. Before, free users got the paywall without seeing anything.
- **Website screens** (pause, today, doomscroll, blocks) are now made from the same templates as
  the Play Store images (`docs/store/source/screens.py`), so the site and the store show the same
  app. The old Insights screen is gone.

## 2026-12-12 — Dutch slogan, natural Dutch, and one change everywhere

- Dutch slogan: **"Minder scherm. Meer leven."** The English one stays "Use your phone. Don’t
  let it use you." "Gebruik je telefoon. Niet andersom." is gone everywhere.
- Dutch is written, not translated. The website’s Dutch homepage and about 140 app strings were
  rewritten in plain spoken Dutch (for example "we checken even bij je in", "onder je ‘vóór’" and
  "Laat hem jou niet gebruiken" are gone). The manual, store text and Dutch screenshot 05 followed.
- Standing rule (Geoff): a change is made in every place it shows up, at once: app, website,
  manual, store listing and screenshots, docs. Written into CLAUDE.md.

---

## 2026-12-09 — The Play Store page: one orbit, eight screenshots

Geoff compared A, B, C, four panoramas and six triptychs on the canvas "ScreenLimit Play
Store-pagina" and picked triptych 5 ("Je dag in een baan"), to be made Play Store ready with ASO.

- Eight 1080 × 1920 screenshots per language (EN, NL), cut from one panorama. 1–3 are one
  picture: the Today screen on a big tilted phone across 1 and 2, the day's numbers on an orbit.
  4–8: doomscroll pause, pause, blocks, night, week; the orbit line runs on through all eight.
- A phone frame was asked for, so the screenshots keep one. Captions stay under 20% of the image.
- Name "ScreenLimit: App Blocker" / "ScreenLimit: Apps blokkeren"; texts and keyword reasoning in
  `docs/store/LISTING.md`. Old screenshots (Think first, Feed filter) are gone.

---

## 2026-12-07 — Doomscroll pause: breathe first (DS1)

Geoff: "De doomscroll screen kan beter" — five ways on the canvas "ScreenLimit doomscroll-pauze"
(DS1–DS5, each with a night version), then five richer takes on DS1 (DS1A–DS1E). He chose
the plain DS1 ("DS1 doen we").

- A large breathing ring is the centre of the screen: it fills as the seconds run out and says
  "Breathe in" / "Breathe out" every four seconds. Length still 8, 16, 24 s per loop.
- By day: one line above it ("15 minutes without a break · 84 m scrolled"), one sourced fact,
  the mood question, Stop scrolling / 5 more minutes.
- At night (after 23:00): amber ring, the alarm time, two tiles "Stop now 7h 43m" and
  "Another 8 minutes 7h 35m", a sleep fact; no mood question.
- DS1A–DS1E stay on the canvas as ideas for later (today's sessions, own mood history,
  evening-light meter).

---

## 2026-12-07 — The week report on one screen (WR2A)

Geoff: "het weekraport moet in 1 scherm komen te staan niet 10 schermen … het moet ook deelbaar".
Five ways on the canvas "ScreenLimit weekrapport op één scherm" (WR1–WR5); he liked WR2 (tiles),
asked for more analytics, and chose WR2A ("Alles in beeld") of three richer versions.

- **One screen instead of ten** (`src/app/week-story.tsx`, `src/components/WeekReport.tsx`): won
  back with the week's bars against "before" and the change since last week; time a day over the
  last six weeks with the streak; where the time went per app, with the change per app; opens a day
  with the share put away within a minute; pauses let go and long scrolls stopped; the hours of the
  day with the hardest one; days within the timers; years back by 80. A tile without enough data is
  left out.
- **Share** (top right) makes one 9:16 image (1080 × 1920) with totals only, never app names, drawn
  in view as before (capturing off screen closed the app on Android).
- **New numbers, tested** (`src/lib/weekStory.ts`): minutes per app this week and last
  (`appSplit`, the smallest folded into "Other apps" past four), opens a day from Android's own
  counts for both weeks, minutes per hour, per day within the limit, and the change in time won back.
- **Gone:** the ten-screen story, its share menu and "what did you spend it on", and the separate
  weekly report screen (`settings/weekly-report.tsx`, `lib/report.ts`). Insights has one button,
  "Open your week report". The Sunday notification says "Your week on one screen, ready to share."
- Manual and website updated; the website's week screenshots still show the old story.

---

## 2026-12-05 — Settings in three groups (IS1)

Five ways on the canvas "ScreenLimit instellingen opruimen" (now, IS1–IS4); Geoff chose IS1.

- **Premium on top** as a card, with Account and Invite friends as small buttons in it.
- **Three groups** instead of seven: *Your apps & blocks* (Apps, Your pause, App timers, Doomscroll
  limit, Strict mode, Evening mode, Nudges), *Your phone* (Permissions, Keep it running, Language,
  Your age, Haptics) and *Privacy & help* (How ScreenLimit works, About & privacy, Awareness library,
  Send feedback, Export, Delete everything).
- **Time back and the weekly report** left Settings; Insights has "See all your time back" next to
  "Open your weekly report", and a line under the groups says where they went.

---

## 2026-12-05 — One name per feature, no Modules screen, the app in one sentence

Geoff chose points 1, 2, 3 and 5 of a clarity review ("1,2,3,5 doe dit").

- **Focus, not Deep Pause.** The Focus screen is called Focus; the Settings row "Deep Pause" is gone
  (Focus starts from Today, schedules live in Blocks).
- **App timers, not budget.** Every "budget" the user reads is now about app timers (the nudge at 80%,
  the Balanced firmness, the weekly report, the manual).
- **No Modules screen.** It was a second list of switches next to each feature's own screen. It is now
  **Your pause** (`src/app/settings/modules.tsx`, same route): how firm the pause is, and the awareness
  facts on or off. Doomscroll, Strict mode and Websites keep their own switches. Pause, App timers,
  Nudges and Focus have no switch any more and always count as on (`MODULES_WITHOUT_SWITCH`): they only
  act once set up, and someone who switched one off before would otherwise have no way back.
- **The app in one sentence:** "A pause before your apps, and blocks whenever you want." On the
  welcome screen, under Today's greeting during the first week, in About & privacy and as the Play
  Store short description.

---

## 2026-12-05 — Fewer features in v1: no Feed filter, lab, pause styles or Your path

Geoff: "Ik vind de feed filter functionaliteit misschien teveel, de app voelt onduidelijk met de vele
functionaliteiten", then: "Zet uit: feedfilter, the lab en pauzestijlen, path tabblad".

- **Off at build time, code kept** (like Think first and Detox Together): `FEATURES.feed` and
  `FEATURES.lab` are false; `PAUSE_STYLE_PICKER_ENABLED` and `PATH_ENABLED` are new and false
  (`src/config/features.ts`).
- **Feed filter:** gone from Today, Blocks, Settings, the paywall, the Premium diamond and the
  onboarding comparison. Day 2 of the 7-day challenge is now the Doomscroll limit. The Accessibility
  disclosure, About & privacy, the privacy page and the Play declaration only mention website
  blocking as the one thing that looks further than the app's name.
- **The lab:** no lab section in the weekly report and no "which pause worked" screen in the week
  story. Every pause is the ordinary pause.
- **Pause style:** the Settings row is gone and every ordinary pause is "The shield closes", also for
  someone who picked another style before. A Focus, a block and a used-up timer keep their own picture.
- **Your path:** the Settings row is gone; Insights tells the story of the weeks.
- **Today's tools** are Doomscroll limit, App timers, Websites and Strict mode: App timers took the
  Feed filter's place, so the four tiles stay a square.
- Fixed on the way: Blocks still said "Think first" under AI apps while Think first is off.
- Manual (app and website), the website's home and pricing, the store texts: updated to match.
  The store screenshots `05-think` and `07-feed` are not uploaded.

---

## 2026-10-13 — Block hours on two wheels (TS2)

Geoff, on the block editor's two-thumb slider ("19:00 to 09:00" with the left thumb at 9 and the right
at 19): "het werkt niet lekker". Five ways on the canvas "ScreenLimit tijd kiezen" (TS1–TS5); he chose
TS2, "door de hele app". The block editor was the only place with a time-of-day slider: it now has two
wheels, From and Until, like an alarm clock (`src/components/TimeWheels.tsx`), with a tick on every
hour, tap-to-pick and TalkBack increment/decrement. Blocks stay in whole hours. The duration sliders
(Focus, Strict mode, an hour's worth) are not times of day and stay.

---

## 2026-10-13 — The Doomscroll limit is Premium; features that crossed each other

Geoff: "Ik vind dat de doomscroll premium moet zijn", and: "zijn er bepaalde functies die
conflicteren met elkaar".

- **Doomscroll limit: Premium as a whole** (`MODULE_META.doomscroll.premium`). Without Premium it is
  off, and switching it on opens the paywall. It is on during the 7-day challenge. Listed on the
  paywall, the Premium diamond, the onboarding comparison, the website pricing and the manual.
- **Fixed: a Focus started after "Open anyway" waited.** The open-anyway window (up to 15 minutes)
  won over a new Focus, so the app kept opening. Starting a Focus (or a strict session) now ends
  the window for its apps (`usePause.endGrace`).
- **Fixed: the Doomscroll limit broke into "Open for 15 min".** Late at night its pause came after
  8 minutes, inside the time the user chose. It now waits for the end of that time, plus its own
  5 minutes, so the check-in and the pause no longer arrive together.
- **Fixed: a Doomscroll check that fell while the Feed filter overlay was up was lost** for the rest
  of that scroll. It now tries again a minute later.
- **One evening for everything: 23:00** (Geoff chose it). The darker pause, the Doomscroll limit's
  night (8 minutes), the Bedtime template, the "After 11pm" row in Insights and the evening block all
  start at 23:00 now, like quiet hours already did. A Doomscroll night hour someone set themselves stays.
- **Left as is (no conflict in practice):** a fixed pause style
  ("The shield closes") never shows the sand when a timer is used up; a browser that is one of the
  chosen apps gets a pause and, on a blocked site, the site block as well.

---

## 2026-10-13 — Choosing apps: one list by time (AK4); the consent tick always in view

Geoff, on the apps step ("We picked the ones that pull hardest" with "0 of 7 chosen", Gmail and Meet
under Social media): "Deze moet anders". Five designs on the canvas "ScreenLimit apps kiezen"
(AK1–AK5); he chose AK4.

- **One list by time, no groups to open** (`src/components/RankedAppList.tsx`): the five apps that
  pull most on top, numbered, each with its minutes a day and a switch; the three biggest are
  switched on for you (the free version's three). The rest folds away under "Show N apps you hardly
  use". A search button finds any app. A summary says how many are on and their minutes a day.
- **Never switched on for you:** chat, e-mail and calls. Gmail, Outlook, Meet, Teams, Zoom and a few
  more now count as "Messaging" (`src/data/apps.ts`), whatever category Android gives them.
- The choice logic is pure and tested (`src/lib/appRanking.ts`): with nothing measured yet, the known
  scrollers on the phone are switched on instead.
- **The Accessibility sheet** (shield step): the tick box now sits right above "Open settings",
  always in view, and the facts above it use smaller type. Geoff: "This one shouldnt scroll down to
  find the bottom to tick".

---

## 2026-10-13 — No more comparisons with everyday things

Geoff: "Ik zit te overwegen om vergelijking met gewone dingen eruit te halen. Het is wat rommelig in de
app en de 8 coffies vind ik ook raar", then: "Haal het overal weg".

- **Today:** the tile "47m is also" (films, walks, naps, coffees, picked at random each day) is gone,
  and "This week you won back 1h 12m" no longer adds "about a 6 km walk".
- **What ScreenLimit brings you:** "Five ways to see it" is now two: in years by 80 (the years
  formula) and in money. Films, nights of sleep and books are gone, also from the shared text.
- **Doomscroll pause and the scroll-meter tile:** the distance in meters stands on its own; no
  football pitch, Euromast or Eiffel Tower next to it, and no comparison bar.
- **The pause** already lost its "As long as" card (2026-10-13 entry below).
- `src/lib/everyday.ts` and the unused `src/lib/pauseMessages.ts` are removed. The website copy is
  updated (EN+NL); its app screenshots still show the old screens until they are retaken.

---

## 2026-10-12 — The ordinary pause: the shield closes, and your day on a timeline

Geoff: "de normale pause blockscherm is nog niet geanimeerd genoeg". Five designs on a new canvas
("ScreenLimit pauzescherm in beweging", PM1–PM5); he first picked PM1, then: "Ik vind eigenlijk de
strict animatie dat het schild dicht gaat beter … maar wel met de tijd en keren erbij".

- **The doors (SP4) on every ordinary pause.** The two halves of the shield slide over the app and
  close with a soft thud; then the closed shield swells with the breath and counts the seconds down
  inside (`DoorsScene` in `src/components/PauseScenes.tsx`). It is the new default pause style,
  "The shield closes"; Settings → Pause style still offers the others and taking turns (where the
  doors come most often). A Focus or block keeps its own picture (BS1).
- **Minutes and opens** replace the "As long as" card (`src/components/TodayCard.tsx`): two big
  numbers that count up, the minutes in the app today and the times opened (the same count the line
  at the top uses). Shown only when today's minutes are known.
- **One screen (2026-10-13):** Geoff: "Maak de tijdlijn en tijd in normale dingen weg zodat het in 1
  scherm past". A first version had a timeline of today's visits and the everyday things; both are
  gone. The italic line under the shield is gone too (the line at the top already says which open
  this is), the shield is a little smaller and the fact uses smaller type. The sourced fact stays.
- With "Remove animations" on, the doors are shown closed and the card shows its end state.

---

## 2026-10-12 — An optional account before the paywall (Google or e-mail code)

Geoff: "voordat we de paywall bereiken een google login of email login doen voor marketing
doeleinde en voor de digital detox leaderboards later". His choices: skippable, Supabase in the
EU, a code by e-mail (no password, no link), marketing as a separate box that is off by default.

- **Where:** a new onboarding step "Save your spot" after "Ready", just before the paywall
  (`src/app/onboarding/account.tsx`). "Later" goes straight on. Settings → Account signs in later,
  switches the e-mails, signs out and deletes the account (Google Play requires deletion in the
  app; the website's /delete-account page covers it without the app).
- **What is stored:** Supabase (Frankfurt) keeps the e-mail address; our `profiles` table keeps
  only the marketing choice and when, and the app language (`supabase/migrations/0001_accounts.sql`,
  row-level security, `delete_my_account()`). Never screen time, apps or pauses: those still never
  leave the phone. Purchases stay with RevenueCat and are not linked to the account.
- **Off until set up:** without `EXPO_PUBLIC_SUPABASE_URL` / `_ANON_KEY` in EAS the step and the
  Settings row are hidden (`accountsAvailable()`), and `ACCOUNTS_ENABLED` in
  `src/config/accounts.ts` switches it off at build time. Without `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`
  only the e-mail code is offered. Supabase loads only when the account is used.
- **Rule 1 of CLAUDE.md** (the only network traffic is RevenueCat and the circle) now also allows
  this account, at the user's own request. The privacy texts in the app, the privacy policy, the
  FAQ and the Data Safety guide say so. Setup for Geoff: `docs/ACCOUNTS-SETUP.md`.

---

## 2026-10-12 — Detox Together out of the app again; equal tool tiles; chapters in the manual

- Geoff, after trying it: "The detox together looks bad take it out of the app". `DETOX_TOGETHER_ENABLED`
  is off again and the manual hides its chapter; nothing of it shows in the app. The code (and the
  neutral "group" wording) stays for a redesign later (canvas DX1–DX5).
- Today's tools are four tiles of the same size, Doomscroll limit included (it was a wide bar above
  three tiles of different sizes).
- The Premium diamond on Today always speaks for Premium: during the 7-day challenge (the free trial)
  it shows "Premium" and opens what Premium gives, with the trial day; it no longer opens the
  challenge, which has its own card on Today.
- The onboarding explains the app once (Geoff: "die pause demo weg … die 3 scherm voorbeelden erin"):
  the pause demo ("A pause before …") is gone, and "How ScreenLimit helps" stays: three screens that
  show a pause, a block and time back. 9 steps.
- After usage access is given, step 2 reads the phone again instead of showing an empty result read
  before access (empty days are no longer cached).
- The manual has a row of every chapter to swipe through at the top of each chapter and article, and
  "Next chapter" / "Previous chapter" under each chapter.

---

## 2026-10-12 — Detox Together on for testing, in neutral words

Geoff: "Doe de schakelaar van detox together aan maar maak de termen meer neutraal … geen liga of
league, gewoon neutrale termen".

- `DETOX_TOGETHER_ENABLED` is on, and the manual shows its chapter (no longer in `off`).
- Everywhere people read it, a "league"/"liga" is now a **group**/**groep**: the app's texts, the
  manual, the invite page `/d/<code>`, the privacy page, the default name ("Sanne’s group") and
  the Play guide. Code names (`league`, `LeagueView`, the API paths) stay as they are.
- Before a real release: decide whether Detox Together ships; if not, switch it off again.

---

## 2026-10-12 — Think first off in this version, also in the onboarding

Geoff: "ik wil think first uit deze versie halen ook uit de onboarding".

- `FEATURES.ai` and `FEATURES.browserAi` (Think first on AI sites) are off; the code stays, so it can
  come back later as a new feature.
- AI apps such as ChatGPT get the ordinary pause (`withThinkFirst` in `src/data/apps.ts`), also when
  they were saved as AI apps before; they can be chosen in the apps step like any other app.
- The onboarding has no AI step (10 steps). Think first is gone from Today, Settings → Apps and
  Modules, Insights, Blocks → Websites, the paywall and Premium lists, the onboarding's last screen,
  the privacy texts, the manual (via its `off` list, which a test keeps in step with the flags) and
  the website (home, menu, comparison, prices, FAQ, privacy, terms) and the Play texts.
- The 7-day plan's "Think first" day stays: it is advice to do yourself, not the app feature.

---

## 2026-10-12 — Back to before the pact, with the new onboarding and the moving pause

Geoff: "draai dit terug maar wel met de geanimeerde nieuwe onboarding en geanimeerde blockschermen"
(after seeing the app as it was on 4 October, the day before the pact).

- **The app is as it was on 9 October, without the pact:** the new onboarding (2026-10-06) and the
  pause pictures and block-screen intros (2026-10-05) stay; the pact is gone everywhere (its onboarding
  step, the Today card, Settings → My pact, the pact picture in the pause, the manual article, its free
  evening block). A saved "pact" pause style falls back to taking turns.
- **The evening step keeps its promise without the pact:** "Close my apps at 23:00" now sets up an
  ordinary evening block (23:00–07:00) for the chosen apps; "Not now" skips it. Onboarding: 11 steps.
- **v1 (2026-10-11) is undone with it:** Feed filter, Websites, Think first, The lab and Invites are
  on again, the onboarding keeps "three moves", and the Today screen is the fuller one. The entry below
  stays as the record of what v1 was. Kept from after 9 October: the contact address, and Detox Together (built, still switched off).
- **Watch out before release:** the privacy texts are the ones from before v1 again, including claims
  that v1 found untrue ("no servers, ever"). They need the v1 wording back before the app goes to Play.
- The code is not lost: v1 is commit 22a8679, the pact commit 088b649.

---

## 2026-10-12 — Detox Together: a friends' league, after v1 (built, switched off)

Geoff: "Bouw de functie Detox Together … een vriendenliga om samen minder op je telefoon te zitten."
Not part of v1: branch `claude/detox-together`, build flag `DETOX_TOGETHER_ENABLED = false`; with it
off nothing in the app changes. Separate from the 7-day challenge, the trial and Premium (no entry from
the challenge, no Premium reward).

- **What sets it apart, and never changes:** the group never sees minutes or apps, and you win on your
  OWN goal, not on the lowest screen time. Each finished day is judged on the phone; only "kept" or
  "bent" goes to the server.
- **Rules** (`src/lib/detox.ts`, tested): goal = usual day − 60 min (− 30 under 2 h), never above the
  usual day; day 1 = the first full day after joining; after day 7 "keeping it"; dots kept / bent /
  running / resting (two finished days without data); 1 point per day kept, +1 on a group day (at least
  two people with data, all kept); week Monday–Sunday, finale on Monday, the crown stays until the next
  winners, ties share; a streak with one joker a week (a day without data ends it); group streak; six
  badges (night owl is worked out on the phone, so no evening times leave it); the wager is words only.
- **Server: Cloudflare, not Supabase** (Geoff, 2026-10-12: "gebruik cloudflare"). D1 in the EU, next to
  the site and the invites; this replaces SPEC §9's backend for leagues. A member is an HMAC of the
  anonymous RevenueCat id per league, so the id is never stored. Leave = deleted at once; 30 days without
  a sign of life, and empty leagues, are removed nightly. Setup: website/README.md, "Detox Together".
- **Later, not now:** Pause Together (offline at the same time), team against team, joining with an
  iPhone through the website, rewards with Premium. The data model leaves room for the first two
  (`kind`, `team`).
- **Where it shows (flag on only):** a Today card (your league, or an invitation with "Not now"), a
  Together section in Settings (the league, the morning note switch), one line in the pause ("Sanne and
  Joris are keeping it up today", from the league as last seen, no network), the manual chapter
  "Detox Together", the privacy page, About & privacy, and the invite page `/d/<code>` on the site.
- **Morning note without push:** there is no push server, so the note is made on the phone at the first
  use of the morning (ScreenLimit opened, or an app switch the watcher sees), once a day between 06:00
  and 12:00, waiting until 10:00 for every friend's yesterday. Never in the evening; a switch turns it off.
- **Joining:** the link `getscreenlimit.com/d/<code>` shows who invites you and what is shared, then
  Google Play with `league=<code>` in the install referrer; the app opens in "Join X's league" (three
  screens, then the toolkit). Already installed: "open in the app" (`screenlimit://detox/join`). iPhone:
  an honest "not yet" and the waitlist. One league at a time.
- **To switch it on:** set `DETOX_TOGETHER_ENABLED = true`, remove `detox` from `off` in
  `src/data/manual.json` (a test checks the two agree), add the D1 binding (website/README.md), and
  update the Data safety form (docs/PLAY-RELEASE.md, "Als Detox Together aangaat").

---

## 2026-10-11 — v1: simpler, more honest, less confusing (no new features)

Geoff: "de app eenvoudiger, eerlijker en minder verwarrend maken voor de eerste release. Er komen GEEN
nieuwe functies bij." Shown first on the canvas (page "v1: eenvoudiger en eerlijker", V1–V8); Geoff: "Ik
vind de onboarding goed. bouw het", and "die a.i think first uit de app te halen … misschien later als
newest feature erbij."

- **Off for v1, code kept:** Feed filter, Browser AI, Websites, the gambling/adult-site guard
  (`SITE_GUARD_ENABLED`), The lab, invites (`INVITES_ENABLED`) and **Think first** (`FEATURES.ai`). Nothing
  points to them any more: Today's tools, Settings, the Websites tab and Feed filter card on Blocks, the
  paywall and Premium lists, the report and the story, the manual and the website. Without Think first,
  AI apps get the ordinary pause (`withThinkFirst` in `src/data/apps.ts`). To bring one back: switch its
  flag on, remove it from `off` in `src/data/manual.json` (a test checks the two agree), and put its
  lines back in the website copy (`website/src/i18n/site.ts`) and the Play texts.
- **7-day challenge:** days 2 and 3 are Doomscroll limit and Time back while Feed filter and Websites
  are off (`challengeUnlocks` in `src/lib/challenge.ts`).
- **One word per idea:** App timers (not "daily budget"/"daily limit"); the pause firmness is Gentle /
  Balanced / **Firm** (not "Strict"); blocking is only Blocks (scheduled), Focus (now) and Strict mode
  ("Deep Pause", "hard block", "Unbreakable" are gone from what people read; the code names stay).
- **Years:** five age buttons on the years step (22–25 chosen), saved for the timers step and Settings.
- **Privacy, honestly:** no more "no servers, ever" or "nothing has ever left this phone". What is true:
  screen time and apps never leave the phone; a purchase (Google Play, RevenueCat) and an email address
  you type in yourself do go through a server. The accessibility disclosure only names what this build does.
- **Onboarding:** "three moves" removed, no Think first step, no firmness choice at the end (Balanced,
  changeable in Settings → Modules), welcome button after about a second: 10 steps instead of 12. The
  permissions (shield step) stay where they are, near the end: asking before people see the value
  usually costs more drop-off, and "Not now" always works.
- **Today:** one number (Time back this week) and one action (Start Focus, which opens the Focus sheet),
  then the challenge, Up next and the tools (Doomscroll limit, App timers, Strict mode); the pact is a
  quiet line at the bottom; the invite card is gone. The day in detail moved to the top of Insights
  (`DayTiles`).
- **Still to do:** the contact e-mail (`CONTACT_EMAIL`) is not set yet, so "Send feedback" stays hidden;
  the website's app screenshots still show the old Today.

---

## 2026-10-06 — A new onboarding: a story in four parts

Geoff: "het moet echt een onboarding worden die gaat laten zien wat je aan de app hebt en je laat zien
waarom je niet zonder kan" (canvas "Nieuwe onboarding: het hele verhaal", 20 screens). Twelve numbered
steps, about two and a half minutes:

1. **Recognise:** welcome (your apps pulled in, the shield pushes them back) → usage access asked as a
   reveal, with a picture of Android's page (`/onboarding/access`; "not now" goes on without numbers) →
   your last 7 days, the three apps that pull hardest with yesterday's opens, and how late one was open
   last night (`/onboarding/reveal`, `src/lib/lastNight.ts`) → your life in years (`/onboarding/years`).
2. **Feel:** the real pause on your own top app (`/onboarding/feel`) → three moves as a short story
   (`/onboarding/moves`).
3. **Your plan:** apps already picked → timers, with the years turning back to mint → two evenings
   (only when last night ran past 23:00) → the pact, signed by holding the shield → Think first (only
   with an AI app on the phone).
4. **Why not without:** switch your shield on (accessibility, display over apps, notifications in one
   checklist; the full Google Play disclosure with consent first) → you're protected (the doors close
   over your top app) → the paywall with your years, free against Premium row by row, and the trial as
   a line (day 5 reminder, day 7 you decide). Always "continue with the free version".

Measured numbers come from Android's log, read once (`src/store/onboarding.ts`); won-back numbers from
the timers the person sets, always "a goal, not a promise". Whether it works shows in RevenueCat (trials
started); nothing else leaves the phone.

---

## 2026-10-05 — A pause that moves: pictures that take turns, and every block screen its own moment

Geoff: "Ik wil toch kijken voor een meer spectaculair pauze scherm", then "Kunnen ze niet roulerend
voorkomen?" and "Geef alle blockschermen een leuke animatie spectaculair" (canvas pages
"Spectaculaire pauze", "SP4 uitgewerkt" and "Alle blokschermen spectaculair").

- **The pause has five pictures** (`src/components/PauseScenes.tsx`): SP1 northern lights (the
  whole screen breathes), SP2 dark water (the app sinks), SP3 falling sand (today's minutes),
  SP5 your pact in light (word by word) and BS1 for a Focus or block (the app is drawn into the
  shield). Each holds exactly one breathing shield, so the seconds, the breath and "Open anyway"
  work as before.
- **Not a lottery** (`src/lib/pauseScene.ts`, tested): a Focus or block shows BS1; inside the
  pact's evening, SP5; a timer or the daily limit used up, SP3 (only with usage access).
  Otherwise SP1 and SP2 take turns, now and then SP3. Settings → Pause style picks one always.
- **Every block screen opens with its own moment, once, for 2–3 seconds**, then everything
  that was on it is there: SP4 the shield closes like doors (Strict mode; only the first time
  per block), BS2/BS3 the feed brakes by day and the moon comes up at night (Doomscroll limit;
  the breath starts after it), BS4/BS5 the feed gets an end or the skip counter clicks up,
  BS6 the AI spark turns into a light (Think first), BS7 a key flies to the friend who holds it
  (calm on purpose: no flash), BS8 the lock opens when the key is right.
- "Remove animations" on, or `PAUSE_SCENES_ENABLED` off: the last frame, as before.
- **Found in the audit:** a pact made lighter or ended now takes effect at midnight even when
  ScreenLimit was not opened (it is checked on every app switch), and the pact's evening block
  no longer uses up, or gets switched off by, the one free block.

---

## 2026-10-05 — The pact with yourself (PA1 + PA2 + PA3)

Geoff picked the pact from the five onboarding concepts (ON-D) and three of its five uses:

- **PA1 · Write and sign it.** A new onboarding step after the timers (step 4 of 8), and later from Today
  ("Make a pact with yourself") or Settings → My pact. One sentence; the underlined parts (apps, minutes a
  day, closed after what time, why) open a sheet. Holding the button signs it. Signing turns it into app
  timers that add up to its limit and an every-day evening block (`id: 'pact'`, a normal block, made strict
  only if the person does that themselves).
- **PA2 · Your words in the pause.** For the pact's apps the pause shows "You promised yourself: …" and the
  main button says "Keep my pact". Inside the evening window the fact steps aside; opening anyway stays
  possible (rule 5) and is called bending, never breaking.
- **PA3 · On Today.** The sentence, a dot per day (kept / bent / still running / before the pact) and how many
  days held. A dot opens the day: which part held, which bent, and for a bent evening an offer to let Strict
  mode hold it.

Honest by construction (`src/lib/pact.ts`, 13 tests): a pact only promises what is measured — minutes in its
apps from Android's log, and openings anyway in its evening window from ScreenLimit's own pause records (an
opening after midnight counts for the evening before). Firmer changes work now; lighter changes and ending
the pact start tomorrow, like strict rules. Evening times are whole hours, because blocks are.

## 2026-10-04 — Focus: free up to 30 minutes, card under Time back

Geoff: Focus moves up on Today, right under "Time back this week", and the free Focus goes from 25 to 30
minutes ("een halfuurtje" reads easier than a Pomodoro). `FREE_LIMITS.focusMinutes` is 30; Today and Deep
Pause start at it, the slider marks 30 · 1h · 2h · 4h, and the challenge, manual, website and Play listing
say 30. Premium still goes up to 4 hours.

## 2026-10-04 — The manual: help centre, (?) sheets and /help (HM1 + HM5 + HM4)

Geoff asked for an extensive manual with a tutorial and left the choice to us ("kies jij maar, het moet
duidelijk zijn"). Built from the canvas forms:

- **One source of text.** `src/data/manual.json`: 10 chapters, 34 articles, English and Dutch. Each article
  has an intro, numbered steps, "Good to know" tips and a "Try it" route into the app. The website copies the
  file before every build (`npm run sync:facts`), so the app and the site can never explain a feature differently.
- **HM1 · help centre in the app.** Settings → Help → "How ScreenLimit works" (`/help`): search, chapters,
  articles, and "Start the tutorial", which walks through all 34 articles with "Next". Works offline.
- **HM5 · a (?) on key screens.** Today, Blocks (per tab), Insights and the settings screens for Apps, Modules,
  Permissions, App timers, Nudges, Strict mode, block editor, Feed filter, Doomscroll limit, key holder,
  Keep it running, Premium, the challenge and invites. It opens a sheet with the first three steps and
  "Read it all in the manual". The automatic first-visit hint from HM5b is left out for now: the (?) is enough
  without adding a popup to every screen.
- **HM4 · the website.** `/help` and `/nl/help` with search (works without JavaScript as a plain chapter list),
  one page per chapter with every article in full, HowTo structured data, in the sitemap, header and footer.
- **Kept honest by tests.** `manual.test.ts` checks both languages, that every "Try it" route exists, that every
  (?) has an article, and that the numbers in the text (free limits, strict-mode waits, emergency opens,
  doomscroll limits, invite days) match the constants the app enforces. Change a limit and the test says which
  sentence to update.
- **Not built yet:** HM2 (spotlight tour after setup) and HM3 (7-day lessons).

## 2026-10-04 — Gambling and adult sites, always blocked (PK4 + PK5 + PK4)

- **Geoff chose** (canvas, page "Gok/porno: PB1 + slot + hulp + sleutel"): setup PK4,
  block screen PK5, key screen PK4. **Free.** The friend's key **ends the lock**.
  Sharing the key: **option B**, a link.
- **Websites tab, on top:** two switches (gambling sites, adult sites), "Lock it
  in" for 7, 30 or 90 days or for good, and "When it gets hard": talk to someone,
  and a friend who holds the key. While locked the switches cannot go off.
- **Never a trap (rule 5):** the friend's key ends the lock; without it,
  switching off takes 24 hours and can be cancelled. Without a lock, the switch
  in Websites. "Talk to someone" is always on the block screen.
- **Recognition** (`src/lib/siteCategories.ts`, tested): known domains (NL and
  BE first), their own top-level domains (.casino, .xxx…), and a few words that
  only mean one thing. No "sex", "nude" or "escort" on their own: sexual-health
  sites, make-up and Ford Escort clubs must not be blocked. Only the host in
  the address bar of Chrome, Samsung Internet, Firefox, Brave and Edge is read,
  and only while a switch is on.
- **Also without ScreenLimit running:** the native side gets the same rules and
  checks them itself (ForegroundBus.kt), so a guarded site brings ScreenLimit up.
- **The friend's key (option B):** the app sends a link
  `getscreenlimit.com/key#s=<salt>`. The friend's browser makes a 6-digit key,
  shows it only to them, and a lock code (first 40 bits of SHA-256("salt:key"),
  8 characters) to send back. The app keeps only salt + lock code. The salt is
  after "#", so no server sees it; nothing is stored by us. 5 wrong keys: 15
  minutes of waiting.
- **Honest limit:** whoever opens the link first gets the key. If the user opens
  it themselves, they know their own key. The page says it is for the friend;
  cheating takes a deliberate step, like every other way round a block.
- **Check before launch:** the help lines (`src/data/help.ts`: Loket Kansspel,
  Cruks, EPIS, De Luisterlijn, Tele-Onthaal) and their web addresses, and the
  domain list. Build flag: `SITE_GUARD_ENABLED` (src/config/features.ts).

---

## 2026-10-03 — Shared week images: our name and the official Play badge

Geoff: "Maak de deelkaarten wel met logo en naam", then "download de app met
een playstore official download bottom", seen only on the shared image.

- Every shared image opens with the shield, "ScreenLimit" and the week, and
  ends with the tagline and Google's official "Get it on Google Play" badge
  ("Ontdek het op Google Play" in Dutch), with getscreenlimit.com under it.
  The story inside the app shows neither: it is only on what gets shared.
- The badge is the official artwork, unchanged, as vectors
  (`src/components/GooglePlayBadge.tsx`), with a quarter of its height clear
  around it, per Google's badge guidelines. A shared image cannot be tapped,
  so the badge tells people where to look; the text sent along with a share
  links to the Play listing once `APP_DOWNLOAD_URL` in
  `src/config/contact.ts` is filled in (the website until then).

## 2026-10-03 — The weekly story: 10 screens, shareable (WS1–WS10)

- **Geoff chose** the story form (W1) with the 10 most valuable, shareable
  screens: won back, day by day, hardest hour (heatmap), how often you reached
  + longest session, on autopilot (opens under a minute), what worked, which
  pause works for you (lab), best week + goal streak, years by 80, and "what
  did you do with your time?". At the end: **Share this whole report**.
- Built from the phone only (`src/lib/weekStory.ts`, tested;
  `src/services/weekStory.ts` gathers it). A screen without enough data is
  left out, never guessed: no "before" means no "won back" or years screen.
- Player: tap right/left, hold to pause, 6.5 s per screen (no auto-advance
  with reduced motion). Opens from Insights ("Play your week") and the weekly
  report. Premium, like the report.
- Sharing: each screen as a 9:16 image (react-native-view-shot + expo-sharing),
  or the whole week as one image, or every screen in turn. Shared images show
  totals only: the longest session leaves out the app name. "What did you do
  with your time" stays on the phone and only appears on the user's own card.
- The lab's pause names no longer mention the 8 ("Breathe with the shield",
  "The dimmed pause", "A longer pause").
- Personal items stay in the full report below: per app, weak spots, blocks,
  first/last scroll, why you reached, the fact and next week's tip.

---

## 2026-10-03 — Invite friends for Premium (L3)

- **Geoff chose L3** (canvas, "Uitnodig-ladder R2 in 5 vormen"): three reward
  cards. **3 friends = a month of Premium, 5 = a year, 10 = for life.**
- **Friends never pay.** A friend counts once they installed from your link,
  set ScreenLimit up and used it on 3 days. Opal does the same (an account is
  enough); asking friends to pay would mean almost nobody reaches a reward.
- **How:** the link is `getscreenlimit.com/i/<code>`, which sends the phone to
  Google Play with the code; the app reads it back with the install referrer
  (expo-application). The code is the inviter's anonymous RevenueCat id,
  encrypted. The website's worker (`website/functions/api/invite.js`) counts on
  the RevenueCat customers themselves (custom attributes, no database) and
  grants Premium as a RevenueCat promotional entitlement. A friend's RevenueCat
  customer must be at least 2 days old, so made-up ids don't count.
- **Privacy:** this changes CLAUDE.md hard rule 1 a little, like the newsletter
  did: the anonymous RevenueCat id goes to our own server when someone opens
  the invite screen, and once for an invited friend. No names, no screen time,
  no apps. Privacy page and Settings → About say so.
- **Needs** `REFERRAL_SECRET` (already used by the waitlist) and a new
  `REVENUECAT_SECRET` in Cloudflare (website/README.md). Without them the
  server says "off" and the app shows no invite card. Build flag:
  `INVITES_ENABLED` (src/config/billing.ts).
- Not built: friends getting 30 days free instead of 7. That needs an extra
  offer in Play Console first.

---

## 2026-10-03 — The 7-day challenge: seven days, seven unlocks (C3/C3T)

- **Geoff chose C3T** (canvas, page "7-dagenchallenge spectaculair"), "also a
  kind of tutorial", with an explanation of how each part works.
- Everything is on from the start. Each day puts one feature forward: 1 Strict
  mode, 2 Feed filter, 3 Websites, 4 Every app, 5 Blocks on a schedule,
  6 Longer focus, 7 the report (`CHALLENGE_UNLOCKS`, `src/lib/challenge.ts`).
  Day 5 of the canvas ("a reminder") became Blocks on a schedule: the
  reminder is a notification, not something to try.
- "Try it" opens a short sheet: three steps of how it works, then straight to
  the feature (`src/components/ChallengeUnlocks.tsx`). Each tile in the
  challenge screen opens the same sheet. Without Premium the feature screens
  ask for it themselves.
- The paywall's 0/5/7 timeline became "Something new every day" with the
  week's grid; the price, the reminder two days before and "Continue with the
  free version" stay where they were.
- Days now count 1–7 everywhere (the start day is day 1); before, the start
  day showed as day 0 on Today.

---

## 2026-10-03 — Hours are slid, not tapped (U2)

- **Geoff chose U2** (canvas, page "Uren schuiven i.p.v. knoppen"): the
  chosen length big, a slim track to slide over, and − and + for one step.
  `DurationSlider` and `HourRangeSlider` in `src/components/DurationSlider.tsx`,
  stops and maths in `src/lib/slider.ts` (tested).
- Where: Strict mode (15 min → 12 h; quarter hours up to 3 h, then half
  hours; "Till morning · 07:00" stays as a text link), Focus on Today and the
  Deep Pause session (5 min → 4 h; free stops at 25 min, the rest striped,
  sliding past it opens the paywall when you let go), and a block's hours
  (two thumbs; a block through the night fills both ends).
- A light tick on every step (the Haptics setting is respected). TalkBack:
  swipe up or down to step.
- The pause (5 · 10 · 15 min) and app timers stay as they are.

---

## 2026-10-03 — Think first can be switched off; Strict mode gets an emergency open

- **Think first off switch.** Geoff: "Think first needs a turn-off button."
  Settings → Your apps (also where the Think first tile on Today goes) now
  starts with a Think first switch. Off: AI apps open without a question. It
  is the existing `ai` module, now called "Think first" everywhere (also in
  Settings → Modules, where it was "AI control").
- **Emergency open in Strict mode.** Geoff: "Strict mode needs an emergency
  button." The block screen has "Emergency? Open it now" under the buttons. It
  explains when it is meant for, then a 3-second hold opens the app right away
  for 10 minutes, without the wait. 3 per rolling 7 days
  (`EMERGENCY_PER_WEEK`, `src/lib/hardBlock.ts`); it does not make the next
  wait longer. When all 3 are used it says on which day the next comes back,
  and the wait still works. Shown in Strict mode's "Always" list and on the
  website.
- Built directly from Geoff's request without a canvas round, because both
  use existing parts (switch card, hold button) on existing screens.

---

## 2026-09-29 — A Premium diamond on Today (PD3)

- **Geoff chose PD3** (canvas, page "Premium-diamant op Vandaag"): a diamond
  button in Today's top bar, next to settings.
- Free version: the diamond with "7 days free" under it; a tap opens a short
  sheet with the five Premium points and "Start 7 days free" (to the paywall).
- While the 7-day challenge runs: "Day 3/7", to the challenge.
- With Premium: a gold diamond without a tag, to the subscription.

## 2026-09-29 — Everyday things: no songs, no meditations

- Geoff: "8 short meditations" and "20 songs" did not land. Both are gone
  from the everyday things (Today, the pause screen, the website).

## 2026-09-29 — Hold "open anyway" for at most 5 seconds

- The hold on the pause screen grew 3 s per loop (3, 6, 9 s). Geoff: 9 s is
  too long. It is now 3, 4, then 5 s at most.

## 2026-09-29 — Feed filter: the skip counter (FF2) and the end (FF3)

- **Geoff chose FF2 with a science card** (canvas, page "Feed-filter-
  blokscherm"): the overlay shows how often the user kept this feed away
  today, their week as bars, and a sourced fact about scrolling, mood or
  attention. Every overlay counts as a skip; "Show Reels for 10 minutes"
  takes that one back.
- **FF3 after the 10 minutes:** the first feed after that window gets "You've
  reached the end" (the feed fades out at the shield), within half an hour
  of the window ending.
- The design's "about 40 minutes you kept" is left out: the app cannot
  measure time inside Reels honestly, only whole-app time.

## 2026-09-29 — No Attention Bill

- Geoff decided not to build the Attention Bill (what Meta earns from your
  attention, as a monthly invoice). The designs stay on the canvas (page
  "Aandachtsrekening", E1–E5 and F1–F5) for reference only. Nothing of it
  is in the app.

## 2026-09-29 — App timers that add up to your time back (GM1)

- **Geoff chose GM1** (canvas, page "Doel / limiet ronde 2"): a mix of a timer
  per app (like Digital Wellbeing and Screen Time) and hours back a week as
  the goal (like Opal).
- **Onboarding step 3** (after choosing apps): every chosen app gets a timer
  about 30 % under its usual, in steps of 5 minutes, with − and +. Above
  them: the time back a week they add up to (usual minus timer, per app,
  × 7), plus per day, per year and years by 80 (the years formula).
- The timers together are the daily budget, so everything built on the
  budget keeps working. An app with a timer runs out on its own minutes:
  one heads-up at 80 % on opening it, and past it a longer pause that names
  the app's timer. Never a lock ("5 more minutes" stays).
- **Settings → App timers** replaces Daily budget, with the same editor.
  Today shows the goal under "Time back this week".
- The old budget chips and "Measure first" are gone; an app without
  measured use gets 30 minutes until there is data.

## 2026-09-29 — Today: the K1a dashboard

- **Geoff chose K1a** (canvas, page "Home: K1 uitgebreid"). Today opens with
  tiles instead of one big number:
  - **Time back this week**, with a small line of the minutes won back per day.
  - **Where your time went**: Today / Week / Month, the total against the
    usual (the week before ScreenLimit) *up to this time of day*, a stacked
    bar, and per app its minutes, a change chip, its pauses as dots and a
    seven-day line. One line names the biggest win. "See all apps" opens Week.
  - Small tiles: opened (against yesterday), let go (ring), thought first,
    scroll meter; then the week as bars against "before", and what the time
    back is also (a film, a walk…).
- The focus card follows with the goal sentence; challenge, up next and the
  tools stay below. Everything is counted on the phone, as before.

## 2026-09-28 — Doomscroll pause: meters by day, sleep at night (D1 + D3)

- **By day** the headline is the distance: "Your thumb scrolled 94 m", next
  to a landmark (tennis court, Olympic pool, football pitch, Euromast, Eiffel
  Tower) as two bars. Without a measured distance it falls back to minutes.
- **At night** (the evening window): the phone's next alarm (Android's
  `AlarmManager.getNextAlarmClock`, no permission) turns into "Stopping now
  means 20 more minutes of sleep", with bars for stopping now and for going on
  as long again, plus a sourced sleep fact. The distance moves to one line.
- The old ring is replaced by the breathing shield (8, 16, 24 s). The mood
  question stays. Never a block: "5 more minutes" stays after the breath.
- A sourced fact on both: by day about scrolling, mood or attention; at night
  about sleep. It changes per day and per pause (Geoff, 2026-09-29).

## 2026-09-28 — Think first in three steps (B3)

- **Geoff chose B3** (canvas, page "AI-scherm: A2 + A3 + A4 + wetenschap"):
  1 What for? (learning, writing, code, looking up) → 2 think yourself for two
  minutes (the shield fills, one question at a time, a sourced AI fact) → 3 a
  sentence to take along that asks the AI for hints instead of answers,
  copied to the clipboard when the app opens.
- **Looking something up opens right away:** AI is fine for that.
- **More variety in the science:** seven new sourced AI facts (12 in total),
  from MIT, PNAS Nexus, Science Advances, BJET, HBS, Science and GitHub.
- The separate think-timer screen is gone; step 2 replaces it. Opening the AI
  app stays possible at every step (CLAUDE.md rule 5).

## 2026-09-28 — For everyone from 13, not only adults

- **Geoff wants ScreenLimit for everyone, not 18+ only.** It is now for ages
  13 and over (age chip 13–17 added; texts in app, site, terms, privacy and the
  Play guide updated). Young adults (18–29) stay the main marketing audience.
- **Not under 13:** that puts the app under Google Play's Families policy
  (extra review, rules for every SDK, parental consent), which does not sit
  well with an accessibility-based blocker. A separate decision if ever wanted.
- **Email is 16+.** Leaving an email address (waitlist, weekly tip) is for 16
  and over, the Dutch age for consenting to this yourself (UAVG art. 5). The
  circle, which needs an account, is 16+ as well.

## 2026-09-28 — Strict blocks open after a wait (S2)

- **The 5-second hold is gone.** It was too easy in a weak moment. Geoff chose
  S2 of five strict-mode proposals (canvas, page "Strikte modus"): opening a
  strictly blocked app early means waiting first, then it opens for 10 minutes
  and closes again until the block ends.
- **The wait grows per day:** 15 minutes for the first early open, 30 for the
  second, 60 after that; tomorrow it is 15 again. A finished wait holds for 30
  minutes, so it cannot be saved up. Other apps can be used while waiting.
- **Why it works, said on the screen:** an urge comes like a wave and usually
  fades while you wait; a real need is still there afterwards. Geoff wants
  this explanation shown in the app and on the website.
- **CLAUDE.md rule 5 still holds:** the wait is always possible, so no one is
  ever locked in. Uninstalling is still never blocked (rule 4).
- **Two different screens.** The pause (`src/app/pause/pause.tsx`) is for
  chosen apps and ordinary blocks: breathe, then "Let it go" or "Open anyway".
  The strict block (`src/app/pause/hard-block.tsx`) is only for Strict blocks
  and rules: no "Open anyway", only the wait.

## 2026-09-28 — The figure 8 is no longer the brand

- **PauseLoop8 and its figure 8 are gone.** The product is ScreenLimit and its
  mark is the shield with a pause in it (`src/components/Logo.tsx`,
  `assets/brand`). Where CLAUDE.md or SPEC.md speak of "the 8" as the brand,
  the logo, the pause animation or the name, the shield replaces it.
- **The pause keeps its length rules** (8 s, longer for later opens), but it is
  shown with the shield, for instance its outline filling up, never an 8.
- Designs for the new pause screen: the canvas page "Pauzescherm: 5 opties".

## 2026-09-24 — Name ScreenLimit, package id, domain, website analytics

- **Name: ScreenLimit** (capital L) everywhere users see it: app, Android
  settings, notifications, website, store listing.
- **Package id: `com.getscreenlimit.app`.** Permanent once published on Google
  Play. The EAS slug stays `pauseloop8` (it only links the EAS project), and so
  do internal ids nobody sees (database file, notification channel ids, the
  Kotlin module's namespace).
- **Domain: getscreenlimit.com.** E-mail addresses come later; until then the
  website and docs use `[CONTACT EMAIL]` / `[PRIVACY EMAIL]` placeholders.
- **Icon:** the in-app logo (phone with a limit line), on the Aurora ground.
  Geoff declined the two sets of new logo options.
- **Website analytics:** cookieless Cloudflare Web Analytics is allowed on the
  website (no cookies, no banner, no personal data). This replaces the "never
  any analytics on the site" line in SPEC.md §12. The app itself stays free of
  any analytics (CLAUDE.md rule 1).
- **Dutch:** the app gets a Dutch translation (device language nl → Dutch,
  everything else → English). This replaces "The app UI language is English"
  in CLAUDE.md for Dutch-speaking users.
  How it works: the English text is the key (`tr('…')` in `src/i18n`), the
  Dutch lives in `src/i18n/nl.json`, and a test fails when a text has no Dutch
  or the `{placeholders}` differ. Settings → Language can override the phone's
  language. Stored content keeps its English form (goal ideas, facts) and is
  translated when shown, so switching language never mixes old and new.

---

## 2026-09-24 — Premium, free version and the 7-day challenge

Geoff approved the "Screenlimit verdienmodel" advice and asked to build it.
This replaces SPEC.md §11.

- **Freemium.** Free for good: pauses, Think first (every AI app), the daily
  limit, 3 other apps, 1 scheduled block and Focus now up to 25 minutes (30 since 2026-10-04).
  Premium: every app and block, Strict mode (unbreakable blocks and automatic
  rules), Feed filter, websites and Browser AI, the weekly report and Time
  back history, the lab, the circle. Limits live in `src/lib/premium.ts`.
- **Prices** (Google Play, incl. VAT): €39.99/year (default, 7 days free),
  €6.99/month, €19.99/year for students (school-email code since 2026-12-13), lifetime
  always for sale: a temporary launch offer of €59.99 instead of the regular
  €119.99 ("−50%", `LIFETIME_OFFER` in `src/config/billing.ts`; see 2026-12-13).
- **The trial is the 7-day challenge.** After onboarding the paywall offers
  "Start my 7-day challenge". Local notifications on day 1 and 3, a reminder
  with price and date 2 days before the first charge, and the result on day 7.
  "Continue with the free version" is always visible.
- **No tricks.** No weekly plan, no fake countdowns, cancelling is one tap to
  Google Play, and the price and first charge date sit under the button.
- **Nothing locks in.** When Premium ends a strict block ends, blocks after the
  first rest, and only the 3 most-used apps (measured before Screenlimit) stay
  paused. Settings are kept, so Premium picks up where it left off.
- **Privacy.** RevenueCat on top of Google Play Billing, with an anonymous id
  and no device identifiers. No usage data is sent.
- Build flag `BILLING_ENABLED` (off = everything unlocked); test builds can set
  `EXPO_PUBLIC_PREMIUM_PREVIEW=1` (`npm run build:apk:premium`). Setup steps:
  `docs/PREMIUM-SETUP.md`.

---

## 2026-09-24 — v2 UI in the app

Geoff approved the "Voorstel v2 · UX" page of the mockup and asked to build it.
Built in separate commits on top of `0527ed7` (the last pre-v2 version; revert
the v2 commits, or reset to it, to go back):

- Aurora Glass app-wide, with Bricolage Grotesque + DM Sans bundled.
- Tabs: Today · Blocks · Insights. Settings via the gear on Today.
- Today: blocking status (Protected / Backup / Paused), ring, time back, opens
  stopped, Focus now (a Deep Pause session), next schedules, tools.
- Blocking-status sheet when Android switches detection off.
- Blocks: schedules with a day bar, a block editor and templates; apps with
  what happens when each opens; websites (AI sites only — general website
  blocking is still the open item below).
- The block screen replaces the figure-8 pause: close the app, or answer why,
  pick 5/10/15 minutes and hold to open.
- Onboarding: progress bar and back button; permissions one per screen. The
  accessibility disclosure now names what Feed filter and AI sites read.

---

## 2026-09-23 — Visual direction: Aurora Glass

Geoff chose **Aurora Glass** out of 11 options (6 palettes, 5 premium styles). It
replaces both the Dawn theme and the interim "Ink & Lime" mockup style. The whole
mockup (all 16 screens) is now in Aurora; it is the reference for the app build.

Tokens (dark-first; the app has no light theme for now):

| Role | Value |
|------|-------|
| Background | `#070A12` with three soft glows: sky `rgba(56,189,248,.5)` top-left, violet `rgba(168,85,247,.45)` right, emerald `rgba(16,185,129,.4)` bottom |
| Glass card | `rgba(255,255,255,.06)`, border `rgba(255,255,255,.13)`, blur 22, shadow `0 10 40 rgba(0,0,0,.35)` |
| Text / secondary | `#F3F6FF` / `#A7B0C8` |
| Hairline | `rgba(255,255,255,.12)` |
| Primary action | gradient 135° `#34D399 → #38BDF8`, text `#04121A` |
| Active / on | emerald `#34D399` (switches, selected chips, progress) |
| Links, status | sky `#7DD3FC` |
| Think first (AI) | violet gradient `#A855F7 → #6366F1`, tint `rgba(168,85,247,.14–.18)` |
| Feed filter card | emerald tint `rgba(52,211,153,.14)`, border `rgba(52,211,153,.4)` |
| Warning / emergency | amber `#F3B37A` (never red) |
| Fonts | Bricolage Grotesque (headings), DM Sans (body) |

On Android, glass blur needs `expo-blur` (or a flat fallback on low-end devices)
and gradients need `expo-linear-gradient`; both are Expo SDK packages. App icons
in lists come from the phone itself (PackageManager), not bundled logos.

---

## 2026-09-23 — New name: Screenlimit

The product is renamed **Screenlimit**, and the figure 8 is dropped as brand name
and logo. New mark (in the mockup): a phone outline with a horizontal limit line
and a fill that stays below it. Applied to the design mockup so far; the app
code, package id, website and store listing still say PauseLoop8 and need a
separate, planned rename. Check the name's availability (Play Store, domain,
trademark) before that rename.

---

## 2026-09-23 — Pivot to blocking, new UI, honest numbers

Geoff installed the first APK and found it unspectacular: the features that
mattered (feed filter) were hidden, the onboarding numbers were wrong, and the
look and onboarding did not convince. Decisions:

### 1. The core is blocking, not the 8

PauseLoop8 becomes a blocker in the AppBlock mould. The figure-8 pause is no
longer the core mechanic.

First-version blocking features, in Geoff's words and order:

- **Feed filter** — "strong"; it must be prominent, not buried in settings.
- **Soft block with time** — opening a blocked app shows a screen with the
  option not to open it, or to open it for a chosen time.
- **Schedules** — block apps on a schedule.
- **Websites** — block sites in the browser, not only apps.
- **Strict mode** — a block that cannot be switched off mid-session.

### 2. The USP is AI cognitive retention

"Think first" for AI apps — can you do this without AI? — is what sets the app
apart from AppBlock, and stays.

### 3. New visual direction, supplied by Geoff

Geoff will supply the visual direction (examples / moodboard). The Dawn theme is
superseded once that arrives. Quality bar: AppBlock's level or better.

### 4. Onboarding modelled on AppBlock's flow

Roughly the same flow structure as AppBlock's onboarding, with our own copy,
visuals and UI. Their screens, text and artwork are not copied. Waiting on
screenshots of AppBlock's current onboarding to work from the real flow.

### 5. Screen time comes from Android, never estimated

Fixed in this change (see "What was wrong" below). Every screen-time number the
app shows is computed from Android's own usage log in `src/services/usage.ts`,
with the rules unit-tested in `src/lib/usage.ts`. "Time back" is measured
against a baseline taken during onboarding — the 7 full days before install —
never estimated.

**What was wrong**

- The native reader counted the STOPPED that Android sends after every PAUSED as
  a second close, measured from the start of the 7-day window. Each app switch
  could add days of phantom use.
- The years screen read the app's own database, which is empty on install, so
  it could never agree with the apps screen.
- "Time back" on Today was 5 minutes per "let it go" — an estimate, not a
  measurement.
- Week and the weekly report compared whole-phone time against a chosen-apps
  budget, and a partial week against a full one.

### Open — needs Geoff's call

- **Strict mode and the rules in CLAUDE.md.** Rule 5 says every block has an
  emergency unlock; rule 4 forbids blocking uninstall. AppBlock's strict mode
  does both. Until Geoff decides otherwise, both rules stand: strict mode will
  have no in-session off switch but keep a way out, and will never block
  uninstalling. (Since 2026-09-28 that way out is a wait, not a daily unlock.)
- **Website blocking widens what the accessibility service reads.** Built on
  2026-09-24 at Geoff's request: the host in the address bar of the supported
  browsers is read while the block list is non-empty or Browser AI is on,
  never the page. The in-app disclosure (O3a) says so; the Play accessibility
  declaration must say the same before release.

## 2026-09-25 — Email addresses, only by choice

Geoff asked for ways to reach users by email. Decided:

- **No account and no login** in the app or before the paywall. Google Play and
  RevenueCat do not give us buyers' email addresses, and a login wall would cost
  more users than it brings in.
- **One exception to "nothing leaves the phone"** (CLAUDE.md hard rule 1): an
  optional card, "One short tip a week?", at the end of the 7-day challenge and
  in the weekly report. Only the address the user types, the app language and
  where in the app it was typed are sent, to the website's `/api/waitlist`
  (Brevo, double opt-in). Never usage data. "Not now" hides it for good.
  Build flag: `NEWSLETTER_ENABLED` in `src/config/features.ts`.
- **Website:** the waitlist records which link brought someone (`?src=`),
  personal invite links (3 confirmed friends = a month of Premium at launch,
  handed out by Geoff via Play promo codes) and a free 7-day plan at `/plan/`.
- Shared texts from the app link to the website with `?src=share`.
- The privacy policy (site and app) says all of this.

## 2026-09-25 — Doomscroll limit

Geoff asked for an anti-doomscroll feature and chose all six parts, shipped as
one module, "Doomscroll limit" (module key `doomscroll`, on by default, build
flag `FEATURES.doomscroll`):

1. **A pause in the middle of a long stretch** in one chosen app: after 15
   unbroken minutes; "5 more minutes" brings the next one 5 minutes later, with
   a longer breath each time (8, 16, 24 s). "Stop scrolling" goes home. It
   never blocks. A native alarm checks back and only fires when the same app
   is still in front with the screen on.
2. **One check-in question** on that pause: better / the same / worse than
   when you started. Stored on the phone, shown in Insights.
3. **Late in the evening** (22:00–06:00) the first pause comes after 8
   minutes, on the dark pause screen.
4. **Scroll meter:** the accessibility service now also receives
   TYPE_VIEW_SCROLLED, for chosen apps only, and adds up distance (pixels, or
   items in a paging feed). No content is read. Totals stay on the phone.
5. **Dimming (Premium):** after "5 more minutes" a warm, dark,
   non-interactive layer grows over five minutes; it goes the moment another
   app comes to the front or the screen goes off. Needs the accessibility
   service.
6. **Insights:** a card on the Week tab: long stretches this week, the
   longest, how often the user stopped, the time of day, how it felt, meters
   scrolled, and a Bedtime block when it happens in the evening.

Free: parts 1–4 and 6 with the default limits. Premium: your own limits and
dimming. While the module is on, the notification "session nudge" is not sent
(the in-app pause does that job better). The Play accessibility declaration in
docs/PLAY-RELEASE.md says all of this.

## 2026-09-25 — Scrolling, not watching; no more mini goals

Geoff's test on YouTube: an hour of podcast kept getting doomscroll pauses,
and the block screen suggested things like "Walk around the block" that made
no sense for the app or the moment.

1. **The Doomscroll limit counts scrolling, not time in the app.** With the
   scroll meter (accessibility service on), the stretch is sampled every 3
   minutes. Only unbroken minutes in which the thumb moved at least
   ~0.1 m/min (about one Short a minute) count; a quiet sample restarts the
   count and closes a run that already had pauses. A long video or podcast
   never gets a pause. Without the meter it stays time-based, as before.
   Rules and tests: `src/lib/doomscroll.ts` (`sampleRun`).
2. **Mini goals are gone.** The onboarding step "What do you want more time
   for?", Settings → Your goals, the "Instead: …" line on the block screen and
   the mini goal in nudges are removed. The `goals` table stays in the schema
   (empty, cleared by "Delete everything") so no migration is needed.
   The onboarding step "What do you want back" is gone too: it promised that
   blocks and nudges were built around the answers, and only "Sleep" did
   anything. That choice stays in Settings → Nudges.
3. **Onboarding, audited (six steps).** Value before asks, and nothing asked
   twice: Your screen time (usage access, asked only here) → Your apps (AI
   apps left out) → Think first for AI apps → the accessibility disclosure
   (the only way to the accessibility settings, so consent always comes
   first) → Two small extras (on top, notifications) → Ready. "You're
   protected" only when detection runs and at least one app is chosen.
4. **Button labels centred on Android:** no font padding, a line height
   that fits the size, and wrapped labels centred.

## 2026-10-13 · Edit block: apps by relevance, wheels and Strict stay
Geoff: keep the time wheels and the Strict switch; the apps in a block must be sorted by
relevance, the grouped list felt like searching. The block editor now uses the same ranked
list as setup (AK4): the apps that pull on top by their 7-day average, the rest folded away
and sorted by relevance (apps that pull, then known scrollers, then time), so a busy Gmail
or WhatsApp never leads. Search still finds any app.

## 2026-10-13 · One ranked app list everywhere; LinkedIn with the other apps
Geoff: the same relevance list in every app picker, and LinkedIn belongs with "the other apps".
Settings → Apps, the block editor and Strict mode now all use the ranked list from setup
(RankedAppList): apps that pull on top by their 7-day average, the rest folded away, most
relevant first. The grouped picker (AppPicker) is gone. LinkedIn moved from the scrollers to
`WORK_PACKAGES` (group Productivity), so it never leads and is never switched on for you.

## 2026-10-13 · Detox Together stays off; manual and site follow the app
Geoff: "zet Detox Together ook uit en update de hele app". Detox Together was already off in
this build (`DETOX_TOGETHER_ENABLED = false`, "detox" in the manual's off list, so its privacy
text and the site's /d/ page only offer the waitlist); that is confirmed, nothing of it
shows. The manual and the site now describe what the app does: the ranked app list instead of
categories, and the hour wheels instead of sliding the hours.
