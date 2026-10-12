# PauseLoop8 — full product specification (v1.0, Android)

PauseLoop8 launches with ALL features below. It is built in phases (see "Build order"), but nothing ships to the public
before phase 6 is done. Every module can be switched on/off by the user (Settings → Modules) AND has a build-time
feature flag, so a feature that causes trouble in Google Play review can be disabled without blocking the launch.

Positioning: an awareness app for phone and AI use, 18+ (young adults 18–29, NL + Flanders), English UI.
Tagline: "Use your phone. Don't let it use you."  Subline: "Pause before you scroll. Think before you prompt."

## 0. The 8 — the core idea (the pause IS the name)
Every pause is a figure 8 that is travelled once in 8 seconds. It is the brand, the logo and the main interaction.
- Shape: a vertical figure 8 (lemniscate of Bernoulli, stretched horizontally ×1.5). Top loop = breathe in (4 s), bottom loop = breathe out (4 s), the crossing in the middle = the moment of choice.
- Motion: a faint track is always visible; a peach→violet gradient stroke (#FF9E80 → #7A5CFA, top to bottom) draws itself along the 8 in exactly 8 s, linear. A small glowing orb-dot (Dawn orb gradient, white ring, violet glow) travels the same path at constant speed, starting and ending at the crossing, first up-left into the top loop.
- Breath cues: the active loop glows (top lobe peaks at 2 s, bottom lobe at 6 s); the "In 4" / "Out 4" pills switch at 4 s. Optional subtle haptic tick at 0 s and 4 s.
- Longer pauses are more loops of the same 8: 2 loops = 16 s, 3 loops = 24 s, with a pill "Loop 1 of 2".
- Logo mark: the same 8, static, with the dot on top of the upper loop. App icon = the mark on the Dawn gradient background.
- Reduced motion: the full 8 drawn, dot resting at the crossing, a quiet 8 → 0 countdown. Night variant: same 8 on #15122A.
- Implementation: react-native-svg path (generated from the parametric formula, ~240 points) + Reanimated: animate strokeDashoffset (pathLength) and move the dot along the same point list, driven by ONE shared 8-second clock. Must run at 60 fps on mid-range Android. Reference: design/source/Dawn-LP-Loop.dc.html and design/fig8.py.


---

## 1. Onboarding (tap-only, never typing)
| ID | Screen | Content |
|---|---|---|
| O0 | Welcome | 8-mark logo + wordmark PauseLoop8, tagline, 3 feature rows (Pause, Think first, Time back), "Get started" |
| O1 | What do you want back? | 10 multi-select tiles: Sleep, Focus, Time with people, Calm, Energy, Creativity, Exercise, Reading, Learning, My own thinking |
| O2 | More time for | Goal chips (read, move, outside, friends, make something, learn, music, rest…); per goal pick 1–3 suggested mini versions of 1–5 min (e.g. "Read 2 pages", "Walk around the block") — these feed P4 and nudges |
| O2b | Your own mind | The AI pillar: "Think first. Prompt second." 2 fact cards with evidence badge; segmented choice of AI strictness |
| O3a | Accessibility disclosure | Google Play prominent disclosure: WHAT PAUSELOOP8 SEES (which app is open; and — only if you enable Feed filter / Browser AI — the parts of those screens needed) / WHAT PAUSELOOP8 NEVER DOES (read messages, type, click, send data). Checkbox + "Allow" |
| O3b | Permissions | Usage access, Display over other apps, Notifications, Accessibility; each row open/granted state, deep link, short why |
| O4 | Apps & budget | Installed launcher apps with real icons + 7-day average; preselect top scrollers and AI apps; daily budget chips (suggestion = ~20 % below current, or "measure a week first") |
| O4b | If nothing changes | Age-range chip → years projection from the phone's real 7-day average: daily_hours × (80 − age) ÷ 16 years. Always paired with "what you can win back" at the budget |
| O4c | Firmness | Gentle / Balanced / Strict (see §8) |
| O4d | Your circle (optional) | "Want someone in your corner?" → invite later / skip |
| O5 | Done | Summary list, lab callout ("the next 2 weeks PauseLoop8 learns what works for you"), "Try a pause now" |

## 2. The pause flow
| ID | Screen | Content |
|---|---|---|
| P1 | The Pause | Full screen over the opened app. App chip ("Instagram · 3rd time today"). The 8 (see §0): 180×272, draws itself in 8 s while the orb-dot travels it; top loop = in, bottom loop = out; In/Out pills in sync. Copy: "Take a breath." / "Follow the 8: up to breathe in, down to breathe out." One awareness fact with source + badge. "Let it go" (primary, sends HOME) / "Open anyway" (enabled when the 8 is complete). Night variant P1n (dark, design exists) after 22:00 or in system dark mode. Reduced motion: static 8 + countdown |
| P2 | Budget used | The 8 runs twice (2 loops = 16 s, pill "2 loops · 16 s"), amber chip (never red), fact about time/years, always offers P3 |
| P3 | What are you looking for? | Bottom sheet, need tiles: Bored, Tired, Avoiding something, Lonely, Stressed, Just habit, Looking for something specific |
| P4 | Alternative | Matching mini version from O2 (e.g. Tired → "Phone on the charger, 3 min breathing"), "Do it" / "Something else" / "Open anyway" |
| P5 | Intention | "How long?" 5 / 10 / 15 min tiles, confirm by holding the button; a quiet timer notification; gentle check when time is up |
| P6 | Hard block | Shown instead of P1 when a hard-block rule applies (§7): lock orb, reason ("you set this yesterday"), when it opens, open early after a wait (DECISIONS.md 2026-09-28), ask your circle |

Grace window: after "Open anyway" or an intention, no new pause for that app until the time is over (default 10 min).

## 3. Think first (AI apps)
- T1: same mechanism for AI apps (ChatGPT, Gemini, Claude, Copilot, Perplexity, Meta AI…): "Can you do this without AI?" → I'll try first (T2) / Start myself, then compare / Quick fact (doesn't count) / Just this once.
- T2 Think timer: 2-minute ring, thinking cues as chips ("What do I already know?", "What's my first idea?"), afterwards "Compare with AI?".
- Stats: % of AI moments where you thought first, brain-first streak.
- Browser AI (module, default OFF): detect chatgpt.com / gemini.google.com / claude.ai etc. in Chrome, Samsung Internet, Firefox by reading only the URL bar via accessibility for those browser packages.

## 4. The app (tabs: Today · Week · Path · Settings)
| ID | Screen | Content |
|---|---|---|
| A1 | Today | Greeting, period switch, hero card: time in chosen apps vs budget ring, pauses, "let go" count, top apps, today's fact |
| A2 | Week | KPI hero, heatmap 7×4 (time of day), per-app bars, pauses vs let-go, AI moments, best day |
| A3 | Your path | Training-wheels phases: Learn (lab, weeks 1–2) → Practice → Lighter (shorter pauses, fewer apps) → Check-in (weekly only). Progress ring per phase; relapse detection brings support back temporarily |
| A4 | Settings | Apps, budget, firmness, night variant, reduced motion, notifications, export data (JSON), delete all data, account (only if circle), subscription, about/privacy |
| A5 | Modules | On/off per module: Scroll control, AI control, Daily budget, Nudges, Awareness facts, The lab, Feed filter, Deep Pause, Hard block, Browser AI, Your circle. Firmness per Scroll/AI control |
| A6 | Time back | Week / Month / Since start: minutes won back, projection in years to age 80, where the time went, before vs after PauseLoop8 |
| A7 | Weekly report | Sunday 19:00 notification "Your week is ready". 10 sections: headline number, time per app, time of day heatmap, pauses & let-go rate, needs (from P3), AI moments & thought-first %, budget days kept, time back & years, what worked best (lab), one suggestion + one fact. Long scroll, shareable image card (no personal details) |
| A8 | Your circle | See §9 |
| L1 | Awareness library | All facts by theme (Scroll, AI & thinking, Sleep, Mood, Attention, Time), each with source, year, link, badge Strong / Study / Early. Rotation: max 1 fact per pause, no repeat within 7 days |

## 5. Nudges (notifications)
- N1: when you've been in chosen apps too long in one session (default 20 min) or budget hits 80 %. Max 3 per day, never between 23:00–08:00 unless Sleep is a goal. Copy is emotional but inviting, built from the user's own goals and first names from O2/circle, e.g. "25 minutes of scrolling. Your 2-page book is still waiting." Two notification actions: "Take a break" / "5 more min".
- N2 Nudge settings: frequency (1–3/day), which triggers, quiet hours, tone preview.

## 6. Extra features
- F1 Feed filter (default OFF): per app block Reels (Instagram), Shorts (YouTube), Explore/For You; messages, search and profiles stay usable. Implemented by detecting those views via accessibility on those packages only and navigating the user back/closing with a friendly overlay. Remote-updatable rules are NOT possible without a server → ship rules in the app, update via app updates.
- F2 Pause together (part of circle, §9): shared sessions with invited people (dinner, study, date night): everyone's chosen apps pause during the session.
- F3 Deep Pause: start now (25/50/90 min) or schedule (e.g. study Mon–Fri 9–12, sleep 23–7). Chosen apps get the pause (or a hard block if "unbreakable" is on). Calls and messages always allowed.

## 7. Hard block (module, opt-in, OFF by default)
- H1 rules: When: 1 h over budget (rest of the day) · after 23:00 (until 07:00) · during Deep Pause · always for chosen apps.
- How firm: Cooldown 15 min / Until the rule ends / Ask your circle.
- Loosening a rule only takes effect the next day; tightening is immediate.
- Emergency unlock: ~~1× per day, hold 5 seconds~~ — replaced on 2026-09-28 by a wait of 15 / 30 / 60 minutes, then 10 minutes open (DECISIONS.md).
- Honest limits: users can still revoke permissions or uninstall; we never use Device Admin or block uninstalling.

## 8. Firmness levels
- Gentle: 1 loop (8 s), no escalation.
- Balanced (default): 1 loop (8 s); 2 loops (16 s) after budget, need question after budget.
- Strict: 2 loops (16 s), need question every 3rd open, 3 loops (24 s) after budget, suggests hard block.

## 9. Your circle (optional, needs account + backend)
- Invite a friend, partner or family member (adults only) via a share link; both must accept; either can leave at any time.
- Per-person permissions: approve unlocks (P6), see weekly total (one number), shared pauses (F2), "waves" (a one-tap encouragement).
- Never shared: which apps, what you looked for, answers, AI prompts, messages.
- Backend: Supabase in EU (Frankfurt) — auth (email magic link + Google), Postgres with row-level security, edge functions, FCM push.
  Stored: display name, circle links, permissions, unlock requests, weekly totals (only if shared), wave events. Retention: unlock requests 30 days.
- In-app and web account deletion (Play requirement). Data export.

## 10. The lab (personal experiment, on device)
- Arms: Breathing 8 (8 s) · Dark 8 (8 s, dimmed screen) · Double 8 (16 s) · Need question first · Fact first.
- Thompson sampling (Beta priors) on outcome "let go or opened < 2 min". Learn phase = first 14 days, then exploit mostly (10 % exploration).
- A3 and A7 show "what works for you" in plain words. All on device.

## 11. Subscription (decide pricing before phase 6)
> Decided and built on 2026-09-24: see docs/DECISIONS.md "Premium, free version and the 7-day challenge".
- RevenueCat, Google Play Billing. Proposed: free = pause, Think first, budget, Today; Premium = lab, weekly report, Time back history, Deep Pause, hard block, feed filter, circle, browser AI. Monthly + yearly + optional lifetime. 7-day trial. Clear subscription disclosure screen.

## 12. Website (separate folder `/website`)
Static site (Astro), same Dawn theme and copy, hosted in the EU. Pages: Home (as designed: hero with the animated 8, live years calculator, features, science with sources, privacy promise, FAQ, download), Privacy policy, Terms, Contact/imprint, Delete account, Science/sources. No trackers.

---

## Native layer (`modules/pauseloop-native`, Kotlin)
- ForegroundDetector: `PauseLoopAccessibilityService` (typeWindowStateChanged; window content ONLY for packages of enabled Feed filter / Browser AI modules) + fallback foreground service (`specialUse`) polling UsageStatsManager.queryEvents (~700 ms). Debounce; ignore launcher, System UI, keyboards, our own app, PiP.
- PauseLauncher: full-screen PauseActivity (new task, excluded from recents); "Let it go" → HOME.
- UsageReader: per-package daily/weekly totals from events; local midnight, DST-safe.
- AppList: launcher apps with icons via `<queries>` (no QUERY_ALL_PACKAGES).
- FeedFilter + BrowserUrl readers (module-gated).
- Scheduler: Deep Pause, hard-block rules, weekly report (WorkManager/AlarmManager exact where allowed).
- PermissionStatus + HealthCheck (service disabled after updates/OEM kills → prompt + notification). OEM guidance screen (Samsung, Xiaomi, Oppo/OnePlus, Huawei) with deep links.

## Local data (SQLite)
apps(package, label, category: scroll|ai|other, selected), usage_events(package, start, end), pauses(id, package, ts, arm, firmness, outcome, need, alternative, intention_min), budgets, goals(goal, mini_versions), facts_seen, deep_pause_sessions, hard_block_rules(+effective_from), lab_arms(alpha, beta), settings, weekly_reports(json).

## Google Play readiness (phase 6)
Target SDK 36 · developer verification · accessibility declaration + demo video · foreground service (specialUse) declaration · health apps declaration (mental wellness, no medical claims) · data safety form (on-device data = not collected; circle data = collected, encrypted in transit, deletable) · privacy policy URL · account deletion URL · subscription disclosure · DSA trader status · 18+ content rating · closed test with 12+ testers for 14 days (if personal developer account).

---

## Build order (all before launch)
| Phase | What | Done when |
|---|---|---|
| 0 Foundation | Expo dev build, native module, detection (both paths), plain pause, "Let it go" → home, HealthCheck | Pause appears reliably < 1 s on Geoff's phone + one other brand |
| 1 Core | O0–O5 onboarding, P1–P5 pause flow incl. the animated 8 (§0) + night variant, T1–T2, budget, A1, A6, L1 + facts.json, settings basics | Full daily use possible |
| 2 Awareness & habits | A2, A3, A5 modules + firmness, N1–N2 nudges, A7 weekly report, the lab | Two weeks of real use gives a report and lab result |
| 3 Extras | F3 Deep Pause, H1 + P6 hard block, F1 feed filter, Browser AI | Each works behind its module toggle |
| 4 Circle | Supabase EU, auth, invites, permissions, unlock approvals, waves, F2 Pause together, account deletion | Two phones can link and approve an unlock |
| 5 Polish | TalkBack pass, contrast, reduced motion, OEM guides, empty/error states, performance, battery test (24 h) | No crashes over 7 days of daily use |
| 6 Launch | RevenueCat + paywall, website, privacy/terms, all Play declarations, closed test | Approved in Play, live |

Each phase: `npx expo run:android` builds, unit tests pass, tested on a real device, Dutch test steps added to `TESTING.md`.
