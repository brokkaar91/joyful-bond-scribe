# ScreenLimit brand: Aurora Glass

**Scheduled tasks (content, blog, social, comparisons, press, weekly report): read
`docs/company/OPDRACHTEN.md` before you start (Geoff, 2026-12-25). It holds the CEO task's current instructions.**

**Rule (Geoff, 2026-12-14): everything made for ScreenLimit uses Aurora Glass. Never the
old Dawn style.** That covers the app, the website, store images and every piece of
content: slides, carousels, posts, stories, thumbnails, video frames, PDFs and
emails. Source: docs/DECISIONS.md, 2026-09-23 "Visual direction: Aurora Glass"; the
values below are the ones in `src/theme/colors.ts` and `website/src/styles/theme.css`.

## Name and line (Geoff, 2026-12-14)

Always say what the app is, the way Opal does ("Opal: Screen Time Control"):

- **Name:** `ScreenLimit: Screen Time Guard` (the same in every language; exactly the Play
  Store maximum of 30 characters).
- **Line 2, what you do with it:** EN "Block apps, Scroll limit & Focus" · NL "Blokkeer apps,
  Scroll limit & Focus" · DE "Apps sperren, Scroll limit & Focus" · FR "Bloque tes apps,
  Scroll limit & Focus".
- **Slogans, for the feeling (Geoff, 2026-12-20):** EN main slogan "Take back your life.", second slogan
  "Less scrolling. More living.", **never together** (not in the same line, heading, slide, caption block
  or video ending; pick one). Main slogan for the hero, the welcome screen, the last carousel slide and
  video endings; the second one for supporting places (closing sections, the blog, the shared week image,
  a caption line) · NL "Minder scherm. Meer
  leven." · DE "Weniger Bildschirm. Mehr Leben." · FR "Moins d’écran. Plus de vie."
- **Copy these word for word; never rephrase them.** Not "Minder telefoon, meer leven", not
  "Minder scrollen, meer leven", not "Take back your attention" as a slogan.
- The last slide of every carousel and the end of every video: name, line 2, slogan, waitlist.
  Never "a short pause before you open an app" as the description of what ScreenLimit is.

## How it works (Geoff, 2026-12-24 and 25)

The one place for what happens when someone opens an app. Posts, videos, articles, pitches and scheduled tasks
read it here; when a prompt or an older text says something else, this wins.

- **You open one of your apps, and a breathing pause comes, once:** 8 seconds, then 16 and 24 the more often you
  open that app on one day. Under the shield are your own minutes and opens in it today. **No fact on a pause:**
  never show one on the pause screen in a picture, a slide or a video.
- **Four pause screens, never switching (Geoff, 2026-12-25).** One layout: the app's icon and name with the feature under it,
  one title, one line, the shield, one card, the buttons. The shield has one fixed look per kind: **violet** when an app
  opens (also when a limit is used up), **green** for the Scroll limit, **blue** for Focus, an App block, "Done for today" and
  your own blocked websites, **violet with a lock** for Strict mode and gambling and adult sites. Never a ring, a braking
  feed or a moon.
- **"Emergency" at the top right of every pause:** hold it and the app opens right away for 10 minutes, once a day for all apps
  together. Not on gambling and adult sites. Never say "3 times a week".
- **Then three choices:** EN "Do something else" · "Open anyway" · "Done for today" — NL "Iets anders doen" ·
  "Toch openen" · "Vandaag niet meer" — DE "Was anderes machen" · "Trotzdem öffnen" · "Heute nicht mehr" —
  FR "Faire autre chose" · "Ouvrir quand même" · "Fini pour aujourd’hui". "Done for today" (purple) keeps that one
  app closed until 06:00; "Open anyway" then still opens it for 10 minutes.
- **Stay and keep scrolling, and the Scroll limit takes over:** it starts at 15 minutes, and you choose your own time. The
  same layout, with "5 more minutes" in the middle and the same card: minutes and opens today. It never asks how you feel
  ("do you feel better than when you started?" is gone since 2026-12-25).
- **No meters scrolled:** never show or mention how far someone scrolled, in the app, a post or a picture (gone since
  2026-12-25; it only measures in the background to tell scrolling from watching).
- **Never two right after each other:** a limit that runs out just after a pause waits five minutes. Only a block that
  begins comes on the minute.
- **An App limit that is used up** gives a longer pause, never a lock, and a heads-up at 80%.
- **On the home screen:** a widget with the time each app has left today, and Focus in one tap. There is a second one
  with your total screen time.
- **The setup asks for two permissions,** usage access and Accessibility. Notifications come after the first pause.
- **One fact a day,** with its source, is at the bottom of Insights.
- **Never say** "Let it go" (or "Laat maar" as a button), "open for 5, 10 or 15 minutes", or that every pause shows a fact.

## Free and Premium (Geoff, 2026-12-23)

The one place for what is free and what it costs. Posts, articles, pitches and scheduled tasks read it
here; when a prompt or an older text says something else, this wins.

- **Free: one app of your choice, for good, with nothing cut short.** Its pause, App limit and Scroll limit
  (it starts at 15 minutes; your own time and dimming are free), as many App blocks as you like and Focus up
  to 4 hours. A block or a Focus closes that one app. Free sees the result of the week: time back and each day,
  and where today went per app.
  Blocking gambling and adult sites is free for everyone.
- **Premium: every app,** plus Strict mode, Site block for any website, the full week (the analysis in Insights,
  the week and month per app on Today, and the weekly report with sharing) and all your time back since day one.
- **Prices:** €39.99 a year with the first month free, €6.99 a month, students €19.99 a year, lifetime €59.99
  as a launch offer (normally €119.99). In the US $39.99, $6.99, $19.99 and $59.99 (later $119.99).
- **In one line:** EN "One app free. Premium for all of them." · NL "Eén app gratis. Premium voor al je apps." ·
  DE "Eine App gratis. Premium für alle." · FR "Une app gratuite. Premium pour toutes."
- **Never say** "everything is free" (Strict mode, websites and the full week are Premium), "3 apps free",
  "7 days free", "1 free block", "Focus up to 30 minutes" or "the Scroll limit is Premium". There is no
  7-day challenge, plan or reset anymore, in the app or on the site (Geoff, 2026-12-23 and 2026-12-24).

## Look at this first

- Example slide: https://getscreenlimit.com/brand/slide-example.png
- Website preview image: https://getscreenlimit.com/og-nl.png
- The website itself: https://getscreenlimit.com

Every new slide must look like it belongs next to these.

## Colors

| Role | Value |
|------|-------|
| Background | `#070A12` (near black), with three soft, blurred glows: sky `#38BDF8` top-left, violet `#A855F7` right, emerald `#10B981` bottom, each at roughly 40–50% opacity |
| Glass card | white at 6% (`rgba(255,255,255,.06)`), border white at 13%, rounded 24–48 px |
| Text | `#F3F6FF` |
| Secondary text | `#A7B0C8` |
| Accent (highlight words, big numbers, eyebrows) | emerald `#34D399` |
| Links, status | sky `#7DD3FC` |
| Primary button | gradient 135° `#34D399 → #38BDF8`, text `#04121A` |
| Warning | amber `#F3B37A`, never red |
| Logo only | the shield's violet gradient `#6F6BFF → #9A5CF6 → #C77DFF` |

## Type

- Headings and big numbers: **Bricolage Grotesque**, bold (700–800).
- Body text: **DM Sans**, regular or medium.
- Both are free Google Fonts and in Canva. If one is missing, use the nearest bold
  grotesque for headings, but never Lexend (the old font).

## Logo

The shield with the pause bars, followed by "ScreenLimit" in white:
- https://getscreenlimit.com/brand/screenlimit-wordmark.png (for slides, top left or top right)
- https://getscreenlimit.com/brand/screenlimit-shield.png (the shield alone)
- https://getscreenlimit.com/brand/screenlimit-app-icon.png (the app icon)

Never a moon, a figure 8, a phone outline or any other mark as the logo.

## Never

- Light backgrounds: lilac, pink, cream, peach or white. Those are the old Dawn style
  (`#F6EEF4`, `#6A4CE0`, `#FF9E80`, `#D9CCFF`, `#FFD9C7`).
- Violet as the main text or button color. Violet appears only as one of the glows,
  in the logo, and for Think first (not in this version).
- Red.
- The old slogan or the figure 8.

## Carousels and slides: made here, not in Canva (Geoff, 2026-12-14)

We stopped using Canva. Carousels are rendered from code, so the colors, fonts and logo
can't drift:

1. Write a spec: `content/carousels/<date>-<slug>/spec.yaml` (slide types `hook`, `stat`,
   `statement`, `list`, `cta`; words between *stars* turn emerald). The format is at the top
   of `website/scripts/carousel.py`; `content/carousels/2026-12-14-nog-een-video/` is an example.
2. `cd website && python3 scripts/carousel.py ../content/carousels/<date>-<slug>/spec.yaml`
   writes `01.png` … and `overview.png` next to the spec (1080×1350, for TikTok and Instagram).
3. Look at `overview.png` and every slide before delivering: no text cut off, nothing overlapping.

A Story (1080×1920) is a spec with `format: story` and one slide of type `fact`; render it
with `--out <its own folder>` so it never overwrites the carousel's `01.png`.

## Social media (Geoff, 2026-12-15)

**Language: English, always.** Everything made or posted for social media is in American English
("canceled", "gray", "program"): slides, Stories, captions, hashtags, alt text, video scripts,
on-screen text and Reddit drafts. Write it as a native English writer would; never translate a
Dutch text. Dutch numbers (for example Het Grote Jongerenonderzoek) may appear as "In the
Netherlands, …" with their source. Messages to Geoff about the work stay in Dutch.

**Fixed English copy** (word for word):
- Last slide (`cta`): title `*ScreenLimit:* Screen Time Guard`, sub `Block apps, Scroll limit & Focus`,
  slogan `Take back your life.`, button `Join the waitlist: link in bio`.
- Caption line before the hashtags: `ScreenLimit: Screen Time Guard. Block apps, Scroll limit & Focus.
  Coming soon to Android, join the waitlist via the link in bio.` After the launch: point to the Play Store.
  **Paused since 2026-12-24** (spam-flag test, `docs/social/PLAYBOOK.md` rule 9): no fixed line in captions;
  the link stays in the bio.
- Story eyebrow: `Fact of the day`. Evidence badges as in the app: `Strong · randomized trial`,
  `Study · association`, `Early · small study`.
- Hashtags (updated by Geoff's request, 2026-12-19; research in `docs/social/PLAYBOOK.md`, "Hashtags"):
  3–5 (Instagram's hard limit is 5 since December 2025), in the caption, all from the **mid-size range
  (about 10K–1M posts)**, never a mega tag. Often `#screentime`, but no tag (that one included) on more than
  3 posts in a row (2026-12-25, against the spam flags); 2 core tags from #digitaldetox
  #socialmediadetox #unplug #offline #doomscrolling; 1 topic tag from the list in the playbook
  (e.g. #productivitytips #studyinspo #revision #jomo #switchoff #disconnecttoreconnect); 1 moment tag
  when there is one (#newyearsresolution, #examseason), otherwise a second topic tag. Never #instagram,
  #focus, #productivity, #mindfulness, #mentalhealth or other tags with millions of posts; not #nosurf
  (mostly surfing photos). At most 2 emoji.
- Growth system (formats, hooks, video length, A/B tests, tags): `docs/social/PLAYBOOK.md`.
- Engagement (Claude is the social media manager, Geoff 2026-12-15): the first line of the caption
  is the hook and holds the words people search for (Instagram search reads captions); always a
  question people can answer in one word or number; always a reason to save or send; alt text on
  every slide; post at the fixed times. Look at what did well last week (Buffer metrics) and do more of it.
- Before the launch is confirmed: "coming soon to Android", never a date and never a download link.

**Accounts and posting:**
- Instagram: @screenlimit_appblocker (business, category Software), profile photo
  `website/public/brand/screenlimit-avatar.png`, bio link `https://getscreenlimit.com/?src=instagram`.
- Buffer (new account since 2026-12-19): organization "My organization" `6b26f168b89ed7777c804da0`;
  Instagram channel @screenlimit_appblocker `6b26f72cb77058c0402b2c2a`; TikTok channel @getscreenlimit
  `6b26f858b77058c0402b374e`. The old organization `6a68b6300f5db4b0fb415c19` and channel
  `6b217ea4b77058c040d4ff86` no longer exist for the connector. Never post to `geoffrbrokk`, Geoff's
  old personal account.
- Images reach Buffer by URL: copy the PNGs to `website/public/social/<date>-<slug>/`, push, wait for
  Cloudflare, then `upload_asset` with `https://getscreenlimit.com/social/<date>-<slug>/<file>`
  (the workspace cannot reach Buffer's upload host directly).
- Times (Europe/Amsterdam): Story 12:30, carousel 19:00. The free plan allows 10 scheduled posts per
  channel, so schedule a day at a time. The scheduled task "ScreenLimit dagelijks Instagram
  (carrousel + Story)" does this every morning.
- Every post goes live without review: check every slide image, every number against its source and
  every word against the brand rules before scheduling. Better to skip a day than to post something wrong.

## Regenerating the brand files

`cd website && python3 scripts/brand-assets.py` (needs `pip install --break-system-packages
fonttools brotli pillow pyyaml cairosvg`).
