# Social learnings log

Newest on top. Every Monday the daily task adds a short entry: the numbers (reach, sends/reach,
saves/reach, watch time, follows), what won, what lost, and what changes. "Too early" is a fine
conclusion. Rules for deciding are in `PLAYBOOK.md`.

## 2026-12-28 (later) — Geoff: test really different kinds of content

He is right. What we called testing was the same video (text on a dark glow) with other words, so no result could tell
us which *kind* works. The one video with a person in it (24 Dec) was never posted. From 29 Dec: `FORMAT-TEST.md`.

## 2026-12-28 — daily review: TikTok reach fell, new format family D (real app screen)

- **Errors:** none new in Buffer. Instagram sound still refused ("Connect this Instagram channel through
  Facebook Login"). Followers: Buffer still gives no follower count on either channel; 0 follows from any post.
- **TikTok reach fell** from 196–286 views (19–24 Dec) to 52, 49 and 69 (25–26 Dec):
  25 Dec native video 8.2 s: 52 views, 2.43 s average, 1 like · 26 Dec native video "10 minutes" 9.8 s: 49 views,
  1.81 s average · 26 Dec photo carousel: 69 views, 3.19 s average · 24 Dec photo carousel: 196 views, 3.0 s.
- **27 Dec video (first with motion and sound):** not judgeable. Buffer's TikTok numbers were refreshed 27 Dec
  06:59, before it went out; Instagram (refreshed 21:41) reach 0, views 0.
- **Instagram:** every post since 21 Dec has reach 0–1, 0 shares, 0 saves, 0 follows. The account itself is barely
  distributed; Geoff checks Account Status in the app (PRIORITIES 28 Dec).
- **Kill/scale:** native text video (A) has strike 2 of 3 (25 and 26 Dec under 3 s); the 27 Dec cut decides it.
  Nothing qualifies to scale (no ≥5 s average with real views, no share, save or follow).
- **Likely causes of the TikTok drop, all handled today:**
  1. Retention: every video since 19 Dec held people under 2.7 s, so TikTok tests each new one on fewer people.
     → New format family D: the first frame is the real Scroll limit screen from the app, not a text slide.
  2. The same look nine days running (dark text on the glow background), which reads as templated content.
     → Different look today (a phone with the app screen); A and D alternate from now on (PLAYBOOK rule 7).
  3. Two TikTok posts on the same study on 26 Dec. → New rule 11: one topic per day per channel.
  4. Christmas days (25–27 Dec): possible, can't be changed; we see it in tomorrow's numbers.
  5. The "Promotional content" label (`isBrandOrganic`) is not the cause: the 23 Dec video had it too and got
     206 views. It stays (it is the honest label for our own app).
  Also: posted later in the window (TikTok 17:53) and a hashtag set not used in 7 days.
- **Today:** "My phone, 15 minutes into TikTok:" (hook-relatable, family D, 8.5 s), no study and no number to
  check (15 minutes is where the Scroll limit starts). `carousel.py` got `screen:` for a hook slide.
- **Fixed rule:** the 27 Dec alt text had "Scroll limit and Focus"; alt text uses "&" too (PLAYBOOK rule 12).

## 2026-12-27 — daily review: Instagram carousels stopped; native video gets motion and sound

- **Error:** the 26 Dec Instagram carousel ("10 minutes a day") was flagged "potential spam" again (19:41) and
  appeared via the network anyway (reach 0). Spam test 2 removed every caption cause (no waitlist line, new hashtag
  set, random minute, new look), so the cause is the account or API carousels themselves. Fifth flag in a row.
- **Fact error (26 Dec):** "143 students tried it / did it" counted the control group; only one group got the
  limit. The fix on TikTok/Instagram is in Geoff's browser task (`docs/company/BROWSER-OPDRACHT.md`, point 12).
  Never reuse that line. For every study: does the number cover all participants or only the group that did it?
- **26 Dec posts (video + TikTok photo carousel):** not judgeable. Buffer's TikTok numbers were last refreshed
  26 Dec 06:51 (before posting), Instagram's 21:36 (reach 0, views 0 a few hours after the Reel).
- **Native video of 25 Dec (8.2 s, hook-relatable):** TikTok 52 views, 2.43 s average watch (30%), 1 like;
  Instagram 2 views, reach 1, 9.3 s average (one person looping, noise). Strike 1 of 3 for the native format
  (under 3 s). Views fell from ~200–285 for earlier videos to 52 (Christmas Day, one measurement: keep watching).
- **TikTok photo carousel of 24 Dec:** 196 views, reach 105, 3.0 s average. Still the best hold.
- **Scale:** nothing qualifies (no ≥5 s average with real views, no share, save or follow).
- **Followers:** Buffer still exposes no follower count; 0 follows from any post since 15 Dec.
- **Changed today:**
  1. Instagram carousels stopped (CEO order of 27 Dec and our own rule of 25 Dec). Carousels continue as TikTok
     photo posts on Tue/Thu/Sat. PLAYBOOK "Current strategy" rules 4, 6 and 7 updated.
  2. The native video was silent and a fully still image: two likely reasons people swipe in the first 2 s.
     `reel.py --native` now pushes each slide in slowly (about 4%) and adds an original, quiet ambient pad
     (synthesized with ffmpeg, about −19 LUFS, no licensed music). First video with it today. Judge after three.
  3. Hook: contrarian with the New Year moment ("Don’t make “less phone” your resolution."), an open loop that
     pays off on the next slide; no fact to get wrong. 8.6 s.

## 2026-12-26 — daily review: native video not judgeable yet; TikTok photo carousel holds best

- **Errors:** none new. The 24 Dec Instagram carousel spam flag was logged yesterday.
- **Native video of 25 Dec ("Just checking one thing", 8.2 s):** not judgeable. It is live on TikTok
  (Buffer has its TikTok link), but Buffer's TikTok numbers were last refreshed *before* it went out (0 everywhere)
  and Instagram's 5 hours after (reach 0, views 0). Not counted as a failure; judge on 27 Dec.
- **TikTok photo carousel of 24 Dec ("It's when"):** 185 views, 3.13 s average watch, 0 likes/shares. The best
  hold of anything we posted on TikTok (slide videos: 1.86–2.65 s). Not a scale trigger (≥5 s, share, save or
  follow), but clearly better than the killed format.
- **Instagram (all posts since 19 Dec):** reach 0–4, 0 shares, 0 saves, 0 follows.
- **Followers:** Buffer still exposes no follower count (get_channel has none). 0 follows from any post since 15 Dec.
  Geoff asked again for the real count from the apps.
- **Changed today:**
  1. TikTok now also gets the carousel as a photo post on carousel days (Tue/Thu/Sat), because that format holds
     people best there. PLAYBOOK "Current strategy" rule 4 updated.
  2. Carousel spam test 2, every remaining cause at once: no waitlist line or fixed line in the caption, a hashtag
     set not used in 7 days, 4 tags, a random minute, and a new look (no wordmark/counter, no phone on slide 1).
     If Instagram flags it again, carousels pause on Instagram (Reels only) and keep running on TikTok.
  3. Video and carousel on the same content with different hooks (video hook-number, carousel hook-question).
  4. Instagram sound still refused (channel not connected through Facebook Login); Geoff asked again.

## 2026-12-25 — daily review: first native video; carousel flagged a 4th time

- **Error:** the 2026-12-24 carousel ("It's when", 6 slides) was flagged "potential spam" again and appeared
  via the network at 18:41 (reach 1, views 2). Test 1 (6 instead of 8 slides) failed. That makes four in a row.
- **Judged (TikTok, ≥24 h):** "52 books" 206 views, 2.07 s average of 25.5 s; "No bottom" 212 views, 2.65 s of
  29.5 s; "37 dog videos" 252 views, 1.86 s; "11:47 PM" 285 views, 1.86 s. All under 3 s: the slide-video format
  is killed (it already was on 24 Dec). The TikTok photo carousel of 24 Dec did go through (first one that
  worked) but has no metrics yet: judge it tomorrow.
- **Judged (Instagram):** last 9 posts reach 0–2, 0 shares, 0 saves, 0 follows. The Story of 24 Dec had 2 views
  (scheduled before the pause).
- **Scale:** nothing qualifies (no ≥5 s average, no share, save or follow in the last 7 days).
- **Escalate:** the slide-video family had 0 follows after 10 days, so it is already replaced by family A, the
  7–12 s native video. No native video had been posted yet (24 Dec was a carousel day): today is day 1.
- **Followers:** Buffer gives no follower count; 0 follows from any post since 15 Dec. Geoff to read the real
  count in the apps; it goes in the next entry.
- **Changed today:** first native video (8.2 s, hook-relatable, a Christmas dinner moment, no fact, no number to
  check). Hashtags: #screentime and #socialmediadetox were on 6 posts in a row, which breaks our own "no tag on
  more than 3 posts in a row" rule, so today none of the tags of the last 3 posts (#offline #unplug #jomo
  #digitaldetox, 4 tags). The "always #screentime" rule is changed in PLAYBOOK.md and BRAND.md.
- **Instagram sound failed:** Buffer says the channel must be connected through Facebook Login to search
  and attach music. Reel posted without sound; Geoff asked to reconnect.
- **Next carousel (Sat 26 Dec), all remaining spam causes at once:** no waitlist line and no footer in the
  caption, a hashtag set not used in the last 7 days, 4 tags, a random minute, a new look for slide 1.
  If it is still flagged, the cause is the account or the API carousel itself: then carousels pause and
  Instagram gets only Reels until the account has some reach.

## 2026-12-24 — strategy reset (Geoff: "no followers, change the strategy")

- 9 days, Instagram: reach 0–7 per post, 0 shares, 0 saves, 0 follows; 3 of the last 4 carousels
  flagged as spam. TikTok: 204–284 views per video, average watch 1.9–2.7 s of 23–32 s, 0 follows.
- Conclusion: not a hook problem but a format and account problem. The 25–30 s slide videos lose
  people in the first 2 s; Instagram barely distributes the account (new, automated, 3 posts a day).
- My mistake: the "≥5 posts per variant" rule made every review say "too early", so only hook labels
  changed while the format kept failing.
- Changes (PLAYBOOK.md, "Current strategy"): daily 24-hour review with kill/scale rules; 7–12 s native
  videos (`reel.py --native`) every day to TikTok and Instagram; Instagram Stories paused, carousels
  3× a week without the waitlist line; Geoff on camera + 10–15 min daily engagement.

## 2026-12-24 — spam flag three days running: test 1 (6 slides)

- The 2026-12-23 carousel ("365 hours") was flagged too, so 21, 22 and 23 Dec all failed in Buffer with
  "potential spam" and appeared on Instagram ~9 minutes later anyway (reach 1, 1, 0). The 2026-12-20
  carousel went through. All four had 8 slides and the same waitlist line, so neither explains it alone.
- Test 1 today, one change: 6 slides instead of 8 (caption, waitlist line and hashtags as usual).
  If it still fails, test 2 is the caption without the waitlist line.
- Yesterday: TikTok Reel "52 books" 204 views, 2.0 s average of 25.5 s; Instagram Reel 1 view. TikTok
  Reels keep getting ~200 views each, but people leave in the first 2–3 seconds. Best hold so far:
  hook-contrarian ("It's not your willpower", 2.65 s). Today's carousel is hook-contrarian.
- TikTok photo post retried today (failed on 2026-12-20 because of a TikTok issue at Buffer).

## 2026-12-23 — Instagram "potential spam" on two carousels

- The 19:00 carousels of 2026-12-21 ("No bottom") and 2026-12-22 ("Six minutes") failed in Buffer with
  "Instagram flagged this post as potential spam". Both still appeared on Instagram 8–9 minutes later
  (Buffer lists them as "via network"), with the same caption. Stories, the Reel and the 2026-12-20
  carousel went through normally. Reach of those two carousels so far: 1 and 0.
- Cause unknown. Watch whether it repeats; if it does three days running, test a carousel without the
  waitlist line or with fewer slides, one change at a time.
- Today: hook-howto carousel ("365 hours back"), Reel hook-number ("One hour a day = 52 books a year"),
  Reel shortened to 25.5 s (last Reels: ~3 s average watch time, so shorter is worth trying).

## 2026-12-21 — weekly review (Monday): too early

- Instagram, last 28 days (Buffer, refreshed 2026-12-21 04:47 UTC): 8 posts, reach 18, views 29,
  12 likes, 0 comments, 0 shares, 0 saves, 0 follows. Sends/reach and saves/reach are 0 for every post.
  Reels average 7.5 s watched (of 20–25 s).
- Tags: only the 2026-12-20 posts carry tags (both hook-number), so no hook or format comparison is
  possible yet. Verdict: too early; no winner, no loser, playbook unchanged.
- Best by reach: "Your 2026" carousel (reach 7), "Weekend hour" carousel (reach 5). The "85 checks"
  carousel showed reach 0 nine hours after posting (probably lag; judge on Wednesday).
- TikTok: Geoff's own videos got 252 and 283 views but about 1.9 s average watch time, so the first
  second still loses people. The 2026-12-20 TikTok photo post failed: Buffer reports a TikTok issue
  with photo posts. Until that clears, TikTok gets videos only.
- This week: rotate to the untested hook types. Today carousel = hook-question, Reel = hook-contrarian
  (same content, "No bottom": infinite scroll and pull to refresh).

## 2026-12-20 — new Buffer account, first numbers

- Buffer now runs on Geoff's new account (organization 6b26f168b89ed7777c804da0, Instagram
  6b26f72cb77058c0402b2c2a, TikTok @getscreenlimit 6b26f858b77058c0402b374e). Hook and format tags were
  recreated there; older posts were backfilled without tags, so tag comparisons start today.
- Numbers so far are tiny (reach 0–7 per post, 0 shares, 0 saves): too early for any conclusion.
  Best so far: "Your 2026" carousel (reach 7, 7 likes) and "Weekend hour" carousel (reach 5, 4 likes).
  Reels: "One DM" 6.3 s average of 20 s, "Weekend hour" 8.7 s of 25 s. TikTok "11:47 PM" video:
  39 views but 0.8 s average watch time of 32 s, so its first second loses people.
- Today: hook-number carousel (not used yet in rotation), also posted to TikTok as a photo post.

## 2026-12-19 — hashtags

- Geoff: the hashtags weren't popular enough. Research (PLAYBOOK.md, "Hashtags"): the old pool mixed
  far too big tags (#instagram ~1.75B posts, #focus ~52M) with off-topic or tiny ones (#nosurf is
  mostly surfing, #digitalminimalism ~11K). New pool: mid-size tags (10K–1M), with #digitaldetox,
  #socialmediadetox, #unplug and #offline as core tags. BRAND.md updated.
- Today's 19:00 carousel switched to #screentime #digitaldetox #socialmediadetox #productivitytips #unplug.
- First own Reel from Geoff ("One DM", AI-made, 20 s, hook-relatable) went live 12:16 with the old tags.

## 2026-12-15 — start

- Account @screenlimit_appblocker, 0 posts with metrics yet (Buffer refreshes daily).
- Posts so far: "Jouw 2026" (Dutch test, 7 slides, 7 hashtags) and "Your 2026 on your phone"
  (English, 7 slides, hook-relatable, 5 hashtags), both carousels, 15 Dec evening.
- The Dutch test post is not representative (wrong language for the account); judge from the
  English one onward.
- Baseline to beat: unknown. First real comparison possible around 2027-01-05 (3 weeks of posts).
