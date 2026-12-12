# The ScreenLimit blog: how articles are made

Every day one new article goes online at getscreenlimit.com/blog, in English and
Dutch. This file is the brief for whoever writes it (usually Claude, on a schedule).
The goal is search traffic that lasts and articles people forward to a friend.
One weak article does more harm than a missed day: if an article does not meet
this bar, it is not published.

## 1. Pick the topic

- Take the first topic with `"status": "todo"` in `blog-plan.json`. It has the
  slug, the cluster, the search phrase in both languages and the angle.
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
  as `/plan`, `/science`, `/help` (Dutch: `/nl/plan`, …). Only to pages that exist.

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
- Only features that are in the app now: a pause before chosen apps, the Doomscroll
  limit (Premium), app timers, scheduled blocks, Focus, Strict mode (Premium), website
  blocking (Premium; gambling and adult sites free), the weekly overview, the 7-day
  challenge. No account; usage stays on the phone; no ads or trackers.
- Prices: free version; Premium €6.99/month or €39.99/year with 7 days free; students
  €19.99/year. Android only, launching January 2027 (until then: waitlist).
- Never mention Think first, Detox Together or hiding Reels/Shorts: not in this version.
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

## 8. Comparison pages (weekly)

Every week one comparison from `comparisons` in `blog-plan.json`, written in both
languages as a normal blog article (`cluster: apps`). People who search
"one sec alternative android" are about to choose an app, so these pages convert well,
but only if they are fair. Everything in sections 1–7 applies, plus:

- **Check the other app today, at its own source:** its website, its Google Play and
  App Store pages, its pricing page. Write what it does and costs as of today, with the
  date in the text ("prices checked on 18 December 2026"). Never use memory.
- **A comparison table near the top:** platform (Android/iPhone), price (free part,
  monthly, yearly), what it blocks or pauses, account needed, what data leaves the phone,
  standout feature. Only facts you checked; leave a cell out rather than guess.
- **Say where the other app wins.** Every comparison names at least two real strengths
  of the other app and says who it suits better. This is what makes readers trust it.
- **No put-downs,** no claims about the other company's intentions, no "best" without
  saying for whom. Use the other app's name only to describe it.
- ScreenLimit may be named more than twice here (it is a comparison), but every claim
  about it follows section 5. Until launch: "coming to Android in January 2027, join
  the waitlist".
- Title pattern: "ScreenLimit vs one sec: which pause app fits you? (2026)" or
  "Opal for Android? 5 alternatives that work on Android".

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
