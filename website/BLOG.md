# The ScreenLimit blog: how articles are made

Every day one new article goes online at getscreenlimit.com/blog, in English and
Dutch. This file is the brief for whoever writes it (usually Claude, on a schedule).
The goal is search traffic that lasts and articles people forward to a friend.
One weak article does more harm than a missed day: if an article does not meet
this bar, it is not published.

## 1. Pick the topic

- Take the first topic with `"status": "todo"` in `blog-plan.json`. It has the
  slug, the cluster, the search phrase in both languages and the angle.
  The order is set by real search volume (`docs/seo/zoekvolumes-2026-12.csv`),
  so keep it. When a topic has `also`, those are more phrases people search for:
  answer each of them in the Dutch article (a heading or an FAQ question), in
  natural Dutch, never as a list of keywords.
- Search the phrase yourself (EN and NL) and read the top results. The article
  must be clearly better than all of them: more accurate, more practical, more
  recent, or with something they lack (a calculator, a table, Dutch/Flemish data).
  If that is impossible this week, set `"status": "skipped"` with a `"reason"`
  and take the next topic.

## 2. Research

- Open and read every source you use. A search snippet is not a source.
- Prefer, in this order: peer-reviewed studies and meta-analyses; official bodies
  (WHO, RIVM, Trimbos, CBS, Gezondheidsraad, Sciensano, Ofcom, Pew, OECD);
  universities; established media reporting on a study (then also find the study).
- Every number keeps its exact meaning: who was measured, where, when, how many.
  Never round "a study of 500 students" into "people". Never invent a number.
- Where research disagrees, say so. Honest nuance is what makes this blog trusted.
- At least 4 sources, all `https`, listed in `sources`; at least 3 of them linked
  in the text right where the claim is made.
- Look for Dutch and Flemish data for the Dutch version (CBS, Trimbos, NJi, Netwerk
  Mediawijsheid, Imec Digimeter, UGent, UvA). Use it where it fits.

## 3. What a great article has

- **A first paragraph that answers the question.** No warm-up, no "in today's world".
- **`takeaways`**: 3–5 lines a reader can act on even if they read nothing else.
- **`stat`**: one striking, correct number with its source, if the topic has one.
- **Something to do or keep**: a numbered plan, a checklist, a comparison table, or
  `calculator: years` when the topic is time spent on the phone.
- **At least three `##` sections** with plain, specific headings (they become the
  table of contents). 1,200–2,000 words in English; the Dutch version may be shorter
  but at least 1,000 words.
- **One quotable line**: a sentence someone would screenshot or repeat.
- **`faq`**: 3–5 real questions people search for (check "People also ask"),
  answered in 2–3 sentences each.
- **Internal links**: 2–4 links to other blog articles (same language) or pages such
  as `/science`, `/help`, a feature page (`/features/focus-mode`) or
  `/screen-time-calculator` (Dutch: `/nl/…`). Only to pages that exist.

## 4. Voice

- Warm, calm, practical. Never shaming: the problem is design, not willpower.
- Speak to the reader as "you" / "je". Short paragraphs, concrete examples.
- No filler and no AI tells: no "delve", "in today's fast-paced digital world",
  "it's important to note", "game-changer", "unlock", lists of three adjectives,
  or an em dash in every sentence.
- No medical claims, no diagnoses. "Phone addiction" is not an official diagnosis:
  say so when it comes up. Where someone may be struggling seriously, point to a GP
  (huisarts) or a professional.
- The Dutch version is written for Dutch readers, not translated word for word:
  natural Dutch, Dutch examples, euro amounts, Dutch sources where possible. It keeps
  the same slug, date, cluster and structure.

## 5. ScreenLimit in the article

- Mention ScreenLimit at most twice, only where it genuinely helps the reader, and
  honestly (it is our app; say so). The invitation box under each article is automatic.
- Name and slogan exactly as in `docs/brand/BRAND.md` ("Name and line"): ScreenLimit: Screen
  Time Guard · Block apps, Scroll limit & Focus; slogans EN "Take back your life." (main) and "Less scrolling. More living." (second, never in the same place as the main one), NL "Minder scherm. Meer leven." Copy them word for word, never a variant.
- Only features that are in the app now, by their exact names (English in every
  language, like a brand name; only the Dutch pause is "Pauze"): Pause (before the apps
  you choose), Daily limit, App limit (minutes per app per day), Scroll limit (a pause in
  the middle of a long scroll), App block (blocks on a schedule), Site block (Premium;
  gambling and adult sites free), Strict mode (Premium), Focus and the weekly overview (the
  full one is Premium). There is no 7-day plan, reset or challenge anymore, in the app or
  on the site (Geoff, 2026-12-24). Never the old names (App timers, Doomscroll limit,
  Feed filter, Websites); the tests fail on "Doomscroll limit". URLs such as
  /features/app-timers and search keywords like "app timer android" stay as they are,
  because that is what people type. No account; usage stays on the phone; no ads or
  trackers.
- What happens when someone opens an app: `docs/brand/BRAND.md`, "How it works", always. In short (2026-12-24): one
  pause per opening with three choices, "Do something else", "Open anyway" and "Done for today" (closed until 06:00);
  no fact on a pause any more.
- What is free and what it costs: `docs/brand/BRAND.md`, "Free and Premium", always. In short: one app of
  your choice is free with nothing cut short (pause, App limit, Scroll limit, blocks and Focus); Premium is every
  app, plus Strict mode, Site block and the full week, €6.99/month or €39.99/year with the first month free;
  students €19.99/year (with a code sent to a school email address); lifetime €59.99 as a launch
  offer (regular €119.99). Android only, launching January 2027 (until then: waitlist).
- English is American English: behavior, realize, program, canceled, gray.
- Never mention Think first, Detox Together or hiding Reels/Shorts: Think first is off, the other two are removed from the app.
  The tests fail if you do.
- Comparisons with other apps (one sec, Opal, StayFree, Digital Wellbeing) are fair:
  check their current features and prices on their own sites, and say where they win.

## 6. The file

`src/content/blog/en/<slug>.md` and `src/content/blog/nl/<slug>.md`:

```markdown
---
title: How to stop doomscrolling: 7 steps that work      # ≤ 70 characters, keyword early
description: …                                           # 110–165 characters, a reason to click
published: 2026-12-14                                    # the day it goes online
cluster: doomscrolling                                   # see blog-plan.json
keyword: how to stop doomscrolling
takeaways:
  - …
stat:                                                     # optional
  value: "57%"
  label: …
  source: Max Planck Institute, 2023
  url: https://…
calculator: years                                         # optional
faq:
  - q: …
    a: …
sources:
  - title: …
    publisher: …
    year: 2023
    url: https://…
---

First paragraph that answers the question…

## A specific heading
```

Then in `blog-plan.json` set the topic's `"status": "published"` and add `"published": "YYYY-MM-DD"`.

## 7. Before it goes online

1. A separate review pass: reread the whole article as a strict editor who did not
   write it. Check every number against the opened source, every link,
   the voice rules and the ScreenLimit rules. Fix what it finds.
2. `python3 scripts/blog-og.py` makes the share images (look at one).
3. `npm test` and `npm run build` must both pass. Building outside Geoff's own
   computer: the app's tsconfig one folder up extends `expo/tsconfig.base`, which
   only exists when the app's packages are installed. Create a stand-in first (it is
   git-ignored): `mkdir -p ../node_modules/expo && echo '{"compilerOptions":{}}' > ../node_modules/expo/tsconfig.base.json`
4. Publish (see the scheduled task) and check the live page once Cloudflare has built it.

## 8. Comparison pages (weekly) — SEO pages, not blog articles

Every week one comparison from `comparisons` in `blog-plan.json`. Comparisons are
**SEO pages**: no date in the URL, kept up to date, aimed at people who are choosing
an app. They live at `src/content/pages/{en,nl}/compare/<slug>.md` and appear at
`/compare/<slug>` and `/nl/compare/<slug>` (the `path` in the plan). The overview at
`/compare` lists them automatically. `tests/pages.test.mjs` checks them.

Everything in sections 2, 4 and 5 applies, plus:

- **Check the other app today, at its own source:** its website, its Google Play and
  App Store pages, its pricing page. Write what it does and costs as of today, set
  `checked:` to today, and list those pages in `sources` (at least two). Never use memory.
- **A comparison table near the top:** platform (Android/iPhone), price (free part,
  monthly, yearly), what it blocks or pauses, account needed, what data leaves the phone,
  standout feature. Only facts you checked; leave a cell out rather than guess.
- **ScreenLimit leads (Geoff, 2026-12-19).** The page is ours and must make the case for
  ScreenLimit: the first paragraph says why ScreenLimit fits the reader, the table puts
  ScreenLimit in the first column, with rows where ScreenLimit stands out (Pause with a choice,
  Scroll limit, Site block, no account, student price, price), and the first and longest
  section is "Why ScreenLimit fits …". Never praise the other app with ratings, download
  counts or "the simpler choice", and never end on its strengths.
- **Then say briefly where the other app wins.** One short section after ScreenLimit's,
  with at least two real strengths of the other app (facts, no put-downs), and one line on
  who it suits better. Honesty here is what makes readers trust the page; it is not the focus.
- **No put-downs,** no claims about the other company's intentions, no "best" without
  saying for whom. Use the other app's name only to describe it.
- At least 800 words, at least two `##` sections, 3–5 FAQ, at least two internal links
  (feature pages such as `/features/pause-before-apps`, blog articles), `related` with
  3–4 paths.
- Title pattern (≤ 65 characters): "ScreenLimit vs one sec: which pause app fits you?" or
  "Opal for Android? Alternatives that work on Android".

The file:

```markdown
---
title: "…"                 # ≤ 65 characters, keyword first
h1: "…"                    # the visible heading
description: "…"           # 110–165 characters
lead: "…"                  # 1–2 sentences under the heading
keyword: "one sec alternative android"
kind: compare
updated: 2026-12-17
checked: 2026-12-17
faq:
  - q: "…"
    a: "…"
related:
  - /features/pause-before-apps
  - /blog/how-to-stop-doomscrolling
sources:
  - title: "one sec on Google Play"
    publisher: "Google Play"
    year: 2026
    url: "https://…"
---
```

## SEO pages in general

Besides comparisons there are landing pages (`/app-blocker-android`,
`/stop-doomscrolling-app`), a tool (`/screen-time-calculator`) and feature pages
(`/features/…`), all in `src/content/pages/`. Blog articles should link to them where
it helps the reader: the feature that matches the advice, or the calculator. Keep feature
pages in line with the app's own manual (`src/data/manual.json`) and its Dutch labels
(`src/i18n/nl.json` in the app).

## 9. Refreshing older articles (monthly)

Once a month, take the four articles whose `updated` (or else `published`) date is
oldest and at least 60 days ago:

1. Open every source again. Replace a dead link; replace a number that has a newer
   version (and say what changed in the text if it matters).
2. Search the article's keyword again. If the top results now cover something ours
   misses, add a short section or FAQ.
3. Check every internal link and add links to newer articles on the same topic.
4. Set `updated:` to today in both languages. Do not change `published` or the slug.
5. Sections 7.2–7.4 (share images are not remade unless the title changed:
   `python3 scripts/blog-og.py --all` only then).

## 10. Link every new article from older pages (daily)

A new article that nothing links to is hard for Google to find and to rank. Right after
writing it (before the checks of section 7):

1. Pick 2–3 older blog articles, in the same language, where a reader of that article
   would genuinely want the new one. Do the same in the other language.
2. In each, add the link in the running text: turn an existing phrase into a link, or add
   one natural sentence. At most one new link per older article per day. No "read also"
   lists in the text, and do not change the older article's `updated` date for this.
3. If a feature or landing page in `src/content/pages/` is about the same thing (for
   example a sleep article and `/features/focus-mode`), add the article's path to that
   page's `related` list in both languages, as long as the list has fewer than 6 entries.
4. `npm test` checks that every link leads somewhere.

## 11. Weekly SEO check

`npm run build && npm run seo:check` checks every built page: title, meta description,
one H1, canonical and hreflang, share image, structured data, alt text, internal links,
and the sitemap. Errors must be fixed; warnings are advice. The weekly SEO task runs it,
fixes what lives in `src/content/` and reports the rest to Geoff.
