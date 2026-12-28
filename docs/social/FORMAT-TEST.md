# Format test, 29 December 2026 – 11 January 2027

**ON HOLD since 2026-12-28 (Geoff). Post nothing. When he restarts it, move all dates.**

Geoff (2026-12-28): "Oke de content creatie gaat nergens over er moet duidelijk getest worden met verschillende soorten
content om te kijken wat aanslaat." **While this test runs, this file wins** over the format, rhythm, kill/scale and
carousel rules in `PLAYBOOK.md`, over the task prompt ("reel.py --native every day") and over older notes.
Captions, facts, language, slogans, prices and "How it works" keep following `BRAND.md` and `PLAYBOOK.md`.

**Question:** which *kind* of video makes strangers keep watching and react?
Until now nearly everything was one kind: text on a dark glow. Best average watch time ever: 3.2 s (TikTok photo
post, 26 Dec); text videos 1.8–2.7 s. Those are the baseline. No more text-slide videos during the test.

## Six kinds, two videos each

| Tag (Buffer) | Kind | What makes it different |
|---|---|---|
| `test-challenge` 6b321a38c62895d0de585a52 | Challenge | the viewer plays along |
| `test-people` 6b321a38292e10551fc3b572 | People | a cinematic scene with a person, hardly any text |
| `test-humor` 6b321a38db0813d082b7a8ed | Humor | a joke you send to a friend; no advice |
| `test-app` 6b321a395e47106afe53c6f2 | App in action | you see what ScreenLimit does |
| `test-tip` 6b321a39f9cc51f51ec11db6 | Tip | something you can do right away, without our app |
| `test-geoff` 6b321a3971989f398805a00a | Geoff | the maker talks into the camera |

## Schedule (one video a day; the same file on TikTok and as Instagram Reel)

| Day | Video | File |
|---|---|---|
| Tue 29 Dec | challenge 1, "Bet you can't not scroll for 10 seconds" | `format-test-1/challenge.mp4` (15.4 s) |
| Wed 30 Dec | people 1, "Opened it for one thing" (`isAiGenerated: true`) | `format-test-1/people.mp4` (10.4 s) |
| Thu 31 Dec | humor 1, "My thumb" | `format-test-1/humor.mp4` (12 s) |
| Fri 1 Jan | app 1, "POV: just one video" | `format-test-1/app.mp4` (12 s) |
| Sat 2 Jan | tip 1, "Your feed in gray" | `format-test-1/tip.mp4` (13.2 s) |
| Sun 3 Jan | Geoff 1 (he films and posts it himself; not there: post nothing) | – |
| Mon 4 – Sat 9 Jan | the second of each kind, in this order: humor, tip, challenge, Geoff, app, people | the social task makes them |
| Mon 11 Jan | verdict | – |

The five files are in `website/public/social/` and checked. Post them as they are.

## Keep everything else the same, or we learn nothing
- One post a day per channel, TikTok between 17:00 and 18:00, Instagram between 16:30 and 17:30. No carousels, no
  photo posts, no Stories, no second video.
- 10–16 seconds, the hook in the first frame, a different topic each time, the same end card.
- TikTok: `isBrandOrganic: true`. Tags: the `test-…` tag, `fmt-reel` and a hook tag.
- Don't stop or repeat a kind halfway because of one video.

## Making the second round
`website/scripts/scene.py` renders an animated scene (`content/scenes/*.html`, helpers in `base.js` and `base.css`).
Use a **new scene with a new idea**, not a new text in the old one, but keep the kind. Look at stills of every second.
People 2: recut the footage of `content/videos/2026-12-24-tiktok-ad/` (start with the bikes). Don't use its middle
shot (4–8 s): the woman has a different face there. New AI footage costs credits: only with Geoff's yes.
For the test, the picture inside a scene may have its own colors (a feed, a chat, a game); the end card is always
Aurora Glass with the fixed lines. Never the old light style, never a copy of a real app's design.

## Measuring
Fill in at least 48 hours after posting (Buffer refreshes once a day). TikTok decides; Instagram shows our posts to
almost nobody.

| Video | Views | Avg watch (s) | % watched | Likes | Comments | Shares | Follows |
|---|---|---|---|---|---|---|---|
| *baseline: text video* | 49–286 | 1.8–2.7 | 7–30% | 0–10 | 0 | 0 | 0 |
| *baseline: photo post* | 69–196 | 3.0–3.2 | – | 0 | 0 | 0 | 0 |

## Verdict on 11 January
1. Rank the kinds by average watch time over both videos; shares, comments and follows count extra.
2. **Winner:** both videos above 3.2 s, or a kind with real shares, comments or follows. The top two get four new
   videos each in the two weeks after; the rest stops.
3. **Nothing above 3.2 s:** then the kind of video isn't the problem. Stop making daily posts and put the time into
   Geoff on camera, creators and the account itself.
4. Two videos per kind with 50–200 views is an indication, not proof. Say so.

## Captions, round 1 (TikTok and Instagram may use the same text)

**challenge 1** (hook-question) · TikTok title: Bet you can't not scroll for 10 seconds
> Can you go 10 seconds without scrolling? The frog is the hard part. Tell me which second you almost lost.
> #doomscrolling #unplug #switchoff #phonehabits

**people 1** (hook-relatable) · title: Opened it for one thing
> You picked up your phone for one thing. Two hours later you can't remember what it was. What was yours last night?
> #digitaldetox #offline #jomo

**humor 1** (hook-relatable) · title: Texts with my thumb
> My thumb has never once meant "one video." Send this to someone who was also going to bed early. So, what color was it?
> #doomscrolling #socialmediadetox #phonehabits

**app 1** (hook-relatable) · title: POV: "just one video"
> A scroll limit steps in while you're scrolling, not after. You breathe, then you decide. Coming soon to Android.
> After how many minutes should it tap your shoulder?
> #screentime #digitaldetox #unplug #newyearsresolution

**tip 1** (hook-howto) · title: Turn your feed gray at night
> How to make your Android screen gray at night: Settings, Digital Wellbeing, Bedtime mode, Customize, Screen options,
> Grayscale. Save it for tonight. Would you still scroll in gray, yes or no?
> #digitalwellbeing #offline #switchoff #productivitytips

Source for the tip: [Google's Pixel help](https://support.google.com/pixelphone/answer/7169926?hl=en); the names can differ per phone.
