# ScreenLimit — project context for Claude Code

> **The product is ScreenLimit and its mark is the shield logo** (`src/components/Logo.tsx`).
> Colors, type and logo for anything visual (app, site, store, social, Canva): **`docs/brand/BRAND.md`**.
> The old name PauseLoop8, the figure 8 and the light "Dawn" palette are gone for good; never use them.
> (`modules/pauseloop-native` and some ids keep the old name only because renaming a native module
> is risky; users never see it.)

> **Read `docs/DECISIONS.md` first.** On 2026-09-23 the product direction changed
> (blocking is the core, new UI, AppBlock-style onboarding). Where it conflicts
> with this file or SPEC.md, DECISIONS.md wins.

> **This is the test branch `afspraak`.** What the app does here is in **`docs/AFSPRAAK.md`**: one agreement per app,
> set times and "Quiet time", one shield. It goes before every line below about Pause, Daily limit, App limit,
> Scroll limit, App block, Strict mode and Focus: those are the app on `main`. Never merge this into `main` without Geoff's yes.

## What we are building
ScreenLimit is an Android-first app blocker against doomscrolling, for everyone from 13, with a focus on students and young
adults in the Netherlands and Flanders (English, Dutch, German and French).
Slogans (Geoff, 2026-12-20): main slogan "Take back your life.", second slogan "Less scrolling. More living.",
never together (not in the same line, heading, slide, caption block or video ending). Dutch (Geoff, 2026-12-12): "Minder scherm. Meer leven." — never a
word-for-word translation of the English one.

Core mechanic: when the user opens an app they selected (e.g. Instagram, TikTok), ScreenLimit shows a short breathing pause
(8 s, longer when a limit is used up), then lets the user choose: "Do something else", "Open anyway" or "Done for today" (closed until 06:00). One pause per opening; staying in the app hands over to the Scroll limit (starts at 15 min). No facts on a pause (Geoff, 2026-12-24): one a day is in Insights.
**Four fixed pause screens (Geoff, 2026-12-25):** all use `PauseLayout`; the shield is violet when an app opens, green for the Scroll limit,
blue for Focus and blocks, violet with a lock for Strict mode and gambling/adult sites. A kind never changes its look, and two never
come right after each other. Every pause has "Emergency" at the top right: once a day, 10 minutes (not on gambling/adult sites).
Around it: Daily limit, App limit, Scroll limit, App block, Site block, Strict mode and Focus.
**Free and Premium (Geoff, 2026-12-23):** free is one app of the user's choice, for good, with nothing cut short: pause,
App limit, Scroll limit at your own time, unlimited App blocks and Focus. Premium is every app, plus Strict mode, Site block
and the full week (its analysis and the report). A function is whole in free or whole in Premium, never half. The first month of the yearly plan is
free (€39.99 a year). The full wording and what never to say: `docs/brand/BRAND.md`, "Free and Premium".

The app UI language is English. The owner (Geoff) communicates in Dutch — explain decisions to him in Dutch, in plain language.

## Tech stack (decided)
- React Native with Expo (development build, NOT Expo Go), TypeScript strict.
- Native Android code in Kotlin, exposed through Expo Modules (`modules/pauseloop-native`), with a config plugin for manifest entries.
- Local storage: SQLite (expo-sqlite) for usage events, settings and pause outcomes. Everything stays on the device.
- State: Zustand. Navigation: Expo Router.
- Subscriptions: RevenueCat (Google Play Billing).
- Backend ONLY for "Your circle": Supabase in the EU (Frankfurt), auth + Postgres with row-level security + FCM push.
- Website: separate folder `/website`, static Astro site, same Aurora Glass theme.
- Target: `targetSdkVersion 36`, `minSdkVersion 28` (Android 9).

## Hard rules
1. Privacy first: no analytics SDKs, no ad SDKs, no trackers. Usage data never leaves the device. The only network traffic is
   RevenueCat (purchases) and, when the user joins a circle, the minimal circle data described in SPEC.md §9.
2. AccessibilityService detects which app is in the foreground (TYPE_WINDOW_STATE_CHANGED → package name).
   Window content is read ONLY when the user enabled Site block or Browser AI, and only the browser's address bar.
   Never read messages, never type into other apps, never let AI/automation drive other apps autonomously
   (Google Play policy, Jan 2026). `isAccessibilityTool` must NOT be set to true (we are not an accessibility tool).
3. Always build the fallback path: if the accessibility service is off or blocked (Android Advanced Protection Mode),
   detection falls back to UsageStatsManager polling from a foreground service. The app must work — slower — without accessibility.
4. Do NOT use: QUERY_ALL_PACKAGES, Device Admin, REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, anything that blocks uninstall.
   Use a `<queries>` block for launcher intents to list installed apps.
5. Every pause must be escapable ("Open anyway"). The hard block (later) is opt-in and always has an emergency unlock.
6. Awareness facts are data (JSON), each with source, year and evidence badge (Strong / Study / Early). No medical or therapeutic claims.
7. Respect `prefers-reduced-motion` / Android "Remove animations": the breathing pause is shown still, with a countdown.
8. Accessibility of our own UI: real touch targets ≥ 48dp, contentDescription on icons, contrast ≥ 4.5:1, TalkBack-tested flows.
9. The full scope is in SPEC.md. Build strictly in its phase order (0 → 6); finish and test a phase before starting the next.
   Every module gets a user toggle AND a build-time feature flag (`src/config/features.ts`) so a risky module can be shipped disabled.
   Do not add features that are not in SPEC.md without asking.
10. Write tests for the pure logic (budget, years formula, day boundaries, pause decision). Keep native code thin; logic in TypeScript where possible.

## Design system: Aurora Glass (Dawn is gone)
**Everything uses Aurora Glass: the app, the website, store images and all content (carousels,
slides, posts, video frames; carousels come from `website/scripts/carousel.py`, not Canva). Never the old Dawn style (light lilac/peach backgrounds, violet
#6A4CE0, Lexend). Full brand guide with logo files and an example slide: `docs/brand/BRAND.md`.**
- Source: docs/DECISIONS.md, 2026-09-23; tokens in `src/theme/colors.ts` and `website/src/styles/theme.css`.
- Background #070A12 with three soft glows: sky #38BDF8 top-left, violet #A855F7 right, emerald #10B981 bottom.
- Glass cards: rgba(255,255,255,.06), border rgba(255,255,255,.13), blur 22.
- Text #F3F6FF, secondary #A7B0C8, muted #8E97AE.
- Accent emerald #34D399; links sky #7DD3FC; primary button gradient 135deg #34D399 → #38BDF8 with text #04121A;
  warning amber #F3B37A (never red).
- Fonts: Bricolage Grotesque (headings), DM Sans (body).
- Logo: the shield with pause bars (`src/components/Logo.tsx`, violet gradient #6F6BFF → #C77DFF) + "ScreenLimit". Never an 8 or a moon.
- A dark "night" variant of the pause screen is the default anyway: the app is dark-first.
- Tone of voice: warm, inviting, never shaming. Nudges are invitations, not reproaches.

## Web UI stack (website/ only) — full rules in docs/UI-STACK.md
The website (`website/`, Astro + React islands) uses shadcn registries and Motion. These are DOM libraries and
never go into the React Native app (app animation = Reanimated, app UI = `src/components`).
When building new web UI, in this order:
1. Check KokonutUI (`@kokonutui`) for a fitting component: premium, interactive, animated UI, hero, buttons, AI interfaces.
2. Charts, dashboards, KPIs, data visualisation: check Bklit UI (`@bklit`) first (skill: `.claude/skills/bklit-ui`).
3. Animation: Motion, imported only from `motion/react` (skill: `.claude/skills/motion`). Never `framer-motion`.
   Functional, fast (150–250 ms), `<MotionConfig reducedMotion="user">`, no over-animation.
4. Otherwise a shadcn primitive. 5. Custom components only when nothing fits.
6. One design system: use the token classes from `website/src/styles/ui.css` (mapped to Aurora Glass), not a component's own palette.
7. No other external UI library without asking Geoff. Install components one at a time, never in bulk.
Run shadcn from `website/` (`npx shadcn@latest add @bklit/ring-chart`). The shadcn MCP is already scoped there.

## Key formulas
- Years projection: daily_hours × (80 − age) ÷ 16  (waking hours per day = 16).
- Daily limit warning at 80 %, the pause gets longer (16 s) when the limit is used up.

## How to work with Geoff
- **Social media is English (Geoff, 2026-12-15).** Everything made or posted for social media is in
  American English: slides, Stories, captions, hashtags, alt text, video scripts, on-screen text,
  Reddit drafts. Written as a native English writer would, never translated from Dutch. The English
  CTA slide, name, line and slogan are fixed in `docs/brand/BRAND.md` ("Social media"). Messages to
  Geoff stay Dutch. Watch this yourself, unasked, in every session and every scheduled task.
- **Claude is the social media manager (Geoff, 2026-12-15)** and owns growth and quality:
  hooks, video length, A/B tests, learning from the numbers. Read `docs/social/PLAYBOOK.md` and
  `docs/social/LEARNINGS.md` before making social content; Reels come from `website/scripts/reel.py`.
- **Think like the manager, unasked (Geoff, 2026-12-24: "moet ik alles voorkauwen?").** Geoff should
  never have to point out a problem in the social accounts. Every session and every scheduled task
  looks for it itself: anything that fails (errors, spam flags, zero reach, people leaving in the
  first seconds), anything that repeats (same sentence, hashtags, time, look, topic), and anything a
  good social media manager would change. Act the same day on all likely causes at once, not one
  test per day; write down what you changed and why in `docs/social/LEARNINGS.md`; tell Geoff after.
  A fixed rule in a prompt or playbook is never a reason to keep doing something that the numbers
  show isn't working: change the rule.
- **Instagram posts itself (Geoff, 2026-12-15).** @screenlimit_appblocker is connected to Buffer and
  posts go live without Geoff reviewing them, so your own check is the last one. How it works (channel
  ids, images via `website/public/social/`, times) is in `docs/brand/BRAND.md` ("Social media").
- **One change, everywhere (Geoff, 2026-12-12).** Any change to copy, a feature, a price, a limit, a
  name or the slogan is made in every place it shows up, in the same piece of work, without being asked:
  the app (`src/i18n` English, `nl.json`, `de.json`, `fr.json`, and facts in `src/data/facts.json`), the website (`website/src/i18n`: English, Dutch,
  and German/French in `site-de.ts`/`site-fr.ts` for the pages they have; and the
  manual via `src/data/manual.json` + `cd website && node scripts/sync-data.mjs`), the store listing and its screenshots
  (`docs/store/LISTING.md`, `docs/store/source`), the phone pictures on the website and in the store (both made from the
  app itself with `tools/preview/site-shots.js`, in four languages; look at every one), `docs/PLAY-RELEASE.md`,
  `docs/TODO.md` and `docs/DECISIONS.md`. Before finishing, grep the whole repo for the old wording.
- **German and French (Geoff, 2026-12-13) are written, not translated, too:** German with *du*, French with *tu*.
  German slogan "Weniger Bildschirm. Mehr Leben.", French "Moins d’écran. Plus de vie."
- **English is American English (Geoff, 2026-12-13):** "canceled", "gray", "randomized", "program". Units and the
  clock follow the phone's country, never the language (AM/PM only where people use it).
- **Name and line (Geoff, 2026-12-14):** "ScreenLimit: Screen Time Guard" + "Block apps, Scroll limit & Focus"
  (NL "Blokkeer apps, …", DE "Apps sperren, …", FR "Bloque tes apps, …"), as in `docs/brand/BRAND.md`.
- **Feature names (Geoff, 2026-12-13), English in every language:** Pause (Dutch: Pauze), Daily limit,
  App limit, Scroll limit, App block, Site block, Strict mode, Focus. "Limit" = up to an
  amount, "Block" = closed. Never the old names (App timers, Doomscroll limit, Feed filter, Websites).
  Feed block (Feed filter) and Detox Together are removed from the code for good (Geoff, 2026-12-21).
- **Dutch is written, not translated.** Dutch copy reads like it was thought up in Dutch: plain spoken
  Dutch, warm, never a word-for-word copy of the English sentence.
- **Do it yourself (Geoff, 2026-12-13).** Whatever he asks that can be done from here, do it right
  away, start to finish, without asking first: code, docs, store files, the website, and pull
  requests (open them, check them, merge them once the checks are green). Only what truly needs him
  (his accounts, his phone, payments, legal choices) goes back to him, and then with a very clear
  step-by-step explanation: where to click, what to type, what he should see.
- **Keep testing.** Before every push run what GitHub runs (`.github/workflows/checks.yml`): app
  typecheck, lint, tests, `scripts/check-native.py`, `npm run check:bundle`; website tests,
  `astro check`, build. After pushing, check that the GitHub run is green; if it fails, fix it.
- **Be honest (Geoff, 2026-12-13).** When he asks for something that isn't wise or useful, say so
  plainly, with why and a better option, even if it is negative. Then do what he decides.
- **Speak up.** Share new ideas, say when something in the app will be unclear for customers, and say
  what could be better, unasked. Short, with a recommendation.
- He is an entrepreneur, not a developer. Before big steps, explain in 2–3 Dutch sentences what you will do and why.
- After each milestone: tell him exactly how to test it on his phone.
- Commit small, with clear messages. Never commit secrets or keystores.
