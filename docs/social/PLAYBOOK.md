# ScreenLimit social playbook (Claude is the social media manager)

Geoff, 2026-12-15: "Ik wil dat je voortaan mijn social media manager wordt die groei en kwaliteit
waarborgt voor alles." Claude owns growth and quality of the ScreenLimit social accounts: what to
post, hooks, video length, A/B tests, and learning from the numbers. Brand and copy rules stay in
`docs/brand/BRAND.md` ("Social media"); this file is about what makes content spread.
What we learned so far is in `docs/social/LEARNINGS.md`. Read both before making content.

## Rule zero (Geoff, 2026-12-24)

Geoff should never have to tell us what's wrong. Every run starts by looking for problems itself
(failures, spam flags, zero reach, early drop-off, anything repetitive) and fixes all likely causes
the same day. No rule in this file is a reason to keep doing something the numbers show isn't
working: change the rule and log why.

## NOW RUNNING: format test, 29 Dec – 11 Jan (wins over everything below about formats and rhythm)

Six clearly different kinds of video, two each, one a day. Schedule, files, captions, tags and how we decide:
**`docs/social/FORMAT-TEST.md`**. Read it before making or posting anything. No text-slide videos and no carousels
until 11 January; the kill and scale rules below pause until then.

## Current strategy: reset of 2026-12-24 (wins over anything below that differs)

Geoff, 2026-12-24: "the content doesn't create followers; you should change the strategy, and you
don't." He was right. Nine days of data: Instagram reach 0–7 per post, 0 shares, 0 saves, 0 follows,
three carousels flagged as "potential spam"; TikTok ~200–280 views per video but people leave after
1.9–2.7 s of 23–32 s videos. The old rule "≥5 posts per variant before deciding" meant we kept testing
hook labels inside a format that was failing as a whole. New rules:

1. **Judge every post after 24 hours, every day, not only on Mondays.** No waiting for 5 posts when
   the whole format is at zero.
2. **Kill fast:** a format that gets under 3 s average watch time (video) or 0 interactions
   (carousel) three times in a row is stopped. **Scale fast:** anything with ≥5 s average watch, a
   share, a save or a follow gets two variations in the next three days.
3. **Escalate:** if a format family has 0 follows after 7 days, change the *format family*, not the
   hook. Log it in LEARNINGS.md the same day.
4. **TikTok is the test bed** (it shows every video to ~200 people; Instagram shows ours to almost no
   one yet). Instagram gets what proved itself on TikTok.
   Since 2026-12-26 TikTok also gets each carousel as a photo post (Tue/Thu/Sat, 18:30–20:30): the
   24 Dec photo carousel held 3.1 s on average, better than any slide video (1.9–2.7 s).
   **Since 2026-12-27 carousels go to TikTok only** (photo post): Instagram flagged five carousels in a
   row as spam (21–24 and 26 Dec), also after spam test 2 removed every caption cause. Instagram gets
   Reels only until the account has real reach; then one carousel may be tried again, new look, by hand.
5. **Video is short and native:** 7–12 s, `reel.py --native --keep <1–2 slides>`: no logo bar, no
   slide counter, the payoff starts in the first second, the brand only at the end. Instagram Reels
   get a sound via Buffer's `search_instagram_audio` (low-key, no lyrics).
   Since 2026-12-27 `--native` also gives every slide a slow push-in and an original, quiet ambient pad
   (the first native video was silent and completely still, and TikTok held people only 2.4 s of 8.2 s).
   Judge after three videos with motion and sound whether average watch rises above 3 s.
6. **Less volume on Instagram:** at most one feed post a day; Stories paused until 100 followers
   (they had 0–1 views); no carousels on Instagram since 2026-12-27 (rule 4); the waitlist line moves out
   of the caption (link in bio stays) to rule out the spam flag; 3–5 hashtags.
7. **Format families to rotate:** A) short native text video (daily); B) Geoff on camera (scripts
   every day, he films when he can: this is what usually grows a small account); C) carousel, TikTok
   photo post only (Tue/Thu/Sat; Instagram stopped 2026-12-27 after five spam flags); D) product demo
   (since 2026-12-28): the first frame is a real app screen from `website/src/assets/screens/en/`
   (`screen:` on the hook slide, see `carousel.py`), a 7–10 s native cut. Daily video alternates A and D
   (D on Mon/Wed/Fri/Sun, A on Tue/Thu/Sat next to the photo carousel) until one of them proves itself.
   **2026-12-28: text-only native video (A) has two strikes under 3 s** (25 Dec 2.43 s, 26 Dec 1.81 s);
   if the 27 Dec cut with motion and sound is also under 3 s, A stops and D takes every day.
8. **A new account needs activity:** 10–15 minutes a day of real engagement from the account
   (following and commenting on niche accounts) by Geoff. Claude can't do this.

9. **Never look like a bot (spam flags of 21–23 Dec).** What the flagged posts had in common: the
   same footer sentence word for word every day, nearly the same 5 hashtags every day (#screentime
   #digitaldetox #socialmediadetox #unplug), the same template, posted through the API at exactly
   the same minute. So, every post:
   - **No fixed sentences.** No footer, no repeated CTA line in captions; every caption written new.
     Before posting, compare it with the last 14 captions: no sentence of 6+ words may repeat.
   - **Hashtags rotate:** 3–5 per post from the pool, never the same set twice in 7 days, and no
     single tag on more than 3 posts in a row, #screentime included (2026-12-25: #screentime and
     #socialmediadetox had been on 6 posts in a row).
   - **Time varies:** post at a random minute in a window (video 16:30–18:00, carousel 18:30–20:30)
     instead of 17:00/19:00 sharp; never two feed posts within 4 hours.
   - **No links** or domains in captions or first comments (Instagram treats them as spam).
   - **After a spam flag:** never repost the same post; wait 24 hours, then a new post with new text
     and newly rendered files (new file names).
10. **Never the same thing twice.** Before making anything, list the hooks, topics and facts of the
    last 21 days (`content/carousels/*/spec.yaml` and Buffer): no topic or fact again (except a
    deliberate variation of a post that scaled), never the same hook type two days in a row, and
    rotate the look: alternate dark slides with the other format families (Geoff's own videos,
    screen recordings of the app). If today's idea resembles one of the last 7 posts, pick another.
11. **One topic per day per channel (2026-12-28).** Never two posts on the same study, claim or number
    on one day on TikTok (26 Dec had a video and a photo post on the same study, and both got under 70
    views). On carousel days the video and the photo post have different topics.
12. **Alt text copies the fixed lines too:** "Block apps, Scroll limit & Focus" with "&", never "and".

## What we optimize for

1. **Waitlist signups from social** (`?src=instagram`, `?src=instagram-story`, `?src=tiktok`).
2. Per post, in this order (Instagram's own top signals, Adam Mosseri 2025–2026):
   - **Sends per reach** = shares ÷ reach. Strongest signal for reaching non-followers.
   - **Watch time / completion** (Reels). Average watch time vs the Reel's length.
   - **Saves per reach** = saves ÷ reach. Lasting value; weighs more than likes.
   - Likes per reach, comments, follows from the post.
   Never optimize for raw likes or views alone.

Buffer gives these per post (`list_posts`/`get_post` with `includeMetrics`) and per tag
(`get_aggregated_post_metrics` with `tags`). Metrics refresh once a day, so judge a post after
~48–72 hours, not the same day.

## Formats and rhythm (Europe/Amsterdam)

| What | When | Why |
|---|---|---|
| Story (fact of the day, link sticker) | daily 12:30 | keeps followers warm, drives clicks |
| Carousel 6–8 slides | daily 19:00 | saves and sends; followers |
| Reel 15–30 s (`scripts/reel.py`) | Mon, Wed, Fri 17:00 | reach to non-followers |

Quality beats frequency: skip a day rather than post something weak or wrong.

## Video rules

- **Length: 15–30 s** for text Reels made from slides. Longer only when every second adds
  something (a real tip, a story). 3 s is Instagram's minimum.
- **First frame = the hook.** No logo intro, no fade-in. The first 1–2 seconds decide.
- **On-screen text carries everything**: most people watch muted.
- **Loopable ending**: the last slide (CTA) flows back into the hook, which earns replays.
- No other platform's watermark (Instagram reduces reach for those).
- `reel.py` makes a silent video. Trending audio can only be added in the app, by Geoff.

## Hooks (tag each post with its hook type in Buffer)

| Tag | Formula | Example |
|---|---|---|
| `hook-number` | a surprising number about *you* | "You'll spend 22 years on your phone." |
| `hook-question` | a question they can't skip | "What was your screen time today? Be honest." |
| `hook-contrarian` | flip a belief | "Deleting the app doesn't work. Here's what does." |
| `hook-relatable` | name a moment everyone knows | "Opened Instagram to check one thing. 40 minutes ago." |
| `hook-howto` | a fast, concrete win | "The 10-second Android setting that cut my scrolling." |

Rules: under ~10 words on the slide; the promise is paid off on slide 2 (no bait); never shame
("you're addicted"); no medical claims.

## Making content spread

- **Send trigger** in every post: something people send to a friend ("Send this to the friend
  who…", a relatable moment, a number to compare).
- **Save trigger**: a list, a how-to, a checklist they'll want later.
- **Comment trigger**: a question answered with one number or word.
- Relatable > informative. Specific > general. One idea per slide.
- Current moments (New Year, exams, school phone bans, news) get the moment tag.

## Hashtags (research 2026-12-19, at Geoff's request)

What hashtags do now:
- Instagram caps posts and Reels at **5 hashtags** (December 2025) and advises "fewer (up to 5) more
  targeted hashtags, rather than many generic ones" (Social Media Today, 2025-12-18).
- Adam Mosseri: hashtags don't improve reach by themselves; they tell Instagram what a post is
  about and connect it to a topic (Social Media Today summaries). So the words people search for
  matter more: **the first caption line and the on-screen text carry the search words** ("screen
  time", "doomscrolling", "phone habits", "Instagram", "TikTok", "focus", "study").
- Size: tags with billions or millions of posts bury a small account in seconds. Later (2026):
  10K–200K posts is "the sweet spot", 200K–1M for topic tags, over 1M "sparingly", under 10K too niche.

Post counts (best-hashtags.com, counted 2024–2025, so treat as rough sizes):

| Tag | Posts | Use |
|---|---|---|
| #screentime | ~159K | often, but never on more than 3 posts in a row |
| #digitaldetox | ~167K–233K | core |
| #socialmediadetox | ~58K | core |
| #unplug | ~443K | core |
| #offline | ~661K | core (weekend, outside) |
| #doomscrolling | unknown, clearly on-topic | core for scroll topics |
| #digitalwellbeing | ~30K | ok, sometimes |
| #nosurf | ~54K, but mostly surfing | don't use |
| #digitalminimalism | ~11K | rarely (very small) |
| #jomo / #switchoff / #disconnecttoreconnect | ~173K / ~94K / ~71K | topic: weekend, offline |
| #productivitytips / #productivityhacks | ~299K / ~170K | topic: focus, notifications |
| #studyinspo / #revision | ~607K / ~966K | topic: students, exams |
| #focus / #productivity / #studytips | ~52M / ~5.5M / ~2.2M | too big, don't use |
| #instagram | ~1.75B | never |

Recipe: `#screentime` (unless it was on the last 3 posts) + 2 core + 1 topic + 1 moment (or a second topic). Vary the core tags so we
learn which brings reach; Buffer shows reach per post, so after ~10 posts per tag combination
compare them in the Monday review. Re-check sizes once a quarter.

## Tags in Buffer (organization "My organization" 6b26f168b89ed7777c804da0, new since 2026-12-19)

Hook: `hook-number` 6b277a13544619e160eb5288 · `hook-question` 6b277a13cdca2b4c2a66c321 ·
`hook-contrarian` 6b277a14c7a6e541bd176efb · `hook-relatable` 6b277a14544619e160eb529b ·
`hook-howto` 6b277a14425e7504c4882a36.
Format: `fmt-carousel` 6b277a148853afb10b126c3a · `fmt-reel` 6b277a15425e7504c4882a37 ·
`fmt-story` 6b277a15ba690c34a127102d.
(The old tag ids from the previous Buffer account no longer exist. Posts made before 2026-12-20 were
backfilled into the new account without tags, so tag reports start on 2026-12-20.)
Every post gets exactly one hook tag and one format tag (`tagIds` in `create_post`).

## A/B testing (honest version)

- **Hook test**: the Reel on Mon/Wed/Fri uses the *same content* as that day's carousel but a
  **different hook type** (`reel.py --hook "…" --hook-sub "…"`). Over weeks, compare hook tags
  with `get_aggregated_post_metrics` (sends/reach, saves/reach, watch time).
- **Format test**: carousel vs Reel on the same topic (format tags).
- **Rotate hook types** so each type gets at least 5 posts before any conclusion.
- **Small numbers lie.** With a new account (tens to hundreds of views) differences are noise.
  Decide only when a variant has ≥5 posts and the gap is big (about 1.5× or more). Write down
  "too early" rather than a false winner.
- **Trial Reels** (Instagram shows a Reel to non-followers first) are the real A/B tool, but
  need 1,000 followers and the Instagram app; Buffer can't post them. At 1,000 followers Geoff
  can use them; Claude prepares the variants.

## Decision rules (weekly, Monday)

- **Winner** (top post by sends + saves per reach, clearly above the rest): make a sequel or a
  new angle on it within 7 days; reuse its hook formula.
- **Loser**: a hook type or topic that is clearly last after ≥5 posts gets used less, not never.
- Log every conclusion in `LEARNINGS.md` with the numbers it rests on.

## Inspiration from the other daily tasks (Geoff, 2026-12-21)

Other scheduled tasks write into this repo every morning, and the daily social task reads them
before it picks a topic:
- `content/videos/<date>-ideas/drafts-geoff.md` ("ScreenLimit dagelijks contentpakket", starts at the
  same time): a news scan of the last 48 hours, two face-to-camera video ideas and Reddit drafts.
- The newest blog articles (`website/src/content/blog/en/`) and comparison pages
  (`website/src/content/pages/en/compare/`) from the blog and comparison tasks.
Use them as leads: a news item as hook or angle, a blog article's facts as a carousel, a sequel to a
video idea. They are not sources: open every fact at its own source before it goes in a post. Don't
duplicate their video ideas or Reddit drafts; make different ones or build on them.

## What Claude cannot do (Geoff does these)

- Reply to comments and DMs (no Buffer tool; the Claude browser triggered Instagram's security
  check). Replying in the first hour helps reach.
- Add trending audio, post Trial Reels, film himself (face-to-camera content usually grows
  fastest; Claude writes the scripts).
- Connect TikTok in Buffer.
