# Looking at every screen without a phone

A browser build of the real app, with a made-up phone behind it: twelve apps, ten days of use, a
filled database. It shows layout, texts, numbers and navigation. It does **not** show detection,
the pause over another app, widgets or permissions; that needs a phone.

```bash
npm ci                                   # once
export NODE_PATH=$(npm root -g)          # Playwright and Chromium are already installed
python3 tools/preview/build.py           # first time ±1 min, then ±10 s; run again after every change
WAIT=1600 node tools/preview/shot.js /tmp/shots/nl 360 "lang=nl&premium=1" /today /blocks "/settings/block-editor?id=s0"
```

`shot.js <folder> <width> "<query>" <route…>` saves the whole screen as one picture and prints per
route: `ok`, or errors, `CUT` (cut-off text), `OUT` (text outside the screen), `NEARLY EMPTY`.
Routes start with a slash; `/today@@Focus@@Nacht` taps those buttons after opening. `DPR=2` gives sharp pictures for Geoff, `HEIGHT=640` a small phone (780 otherwise), `NOGROW=1` only what is on screen, `MOTION=1` with animations, `SMALL=1` also lists buttons under
48 dp. Run a few of these next to each other in one command; four at a time is fine.

Query: `lang=nl|en|de|fr` · `premium=0|1` · `trial=1` (with premium=1: in the free month) · `onboarded=0` (first start) · `detect=0` (accessibility off) ·
`usage=0` (no usage access) · `notif=0` (no notifications) · `grant=1` (a switch goes on when the app sends you to it) · `days=N` (days since install) · `apps=N` (chosen apps) · `empty=1` (no use at
all) · `locale=en-US` (AM/PM and $) · `at=2026-12-21T22:45` (fixed time, UTC).

**The iPhone version** (branch `iphone`): `PHONE=iphone python3 tools/preview/build.py`, and `PHONE=iphone` before `shot.js` too. Its
phone is `shims/iphone.js`. Extra in the query: `data=0` (Screen Time allowed, but no minutes and no names) · `detect=0` (not asked
yet) · `denied=1` (the user said no) · `asked=pause|limit|scroll|block|strict` with `app=N` and the route `/today` (what opens after a tap
on the shield of the Nth app). The shield itself is drawn by iOS and is not in here. Over Today the green button and the background glow
are missing in these pictures: a browser mixes up the colors of two screens, a phone does not.

**The phone pictures on the website** come from here too. Do this whenever a screen, a name or a slogan changes
(CLAUDE.md, "One change, everywhere"), so the homepage never shows an old app:

```bash
node tools/preview/site-shots.js en,nl & node tools/preview/site-shots.js de,fr & wait   # all screens, four languages
node tools/preview/site-shots.js en,nl,de,fr sharecard,today                              # only these
```

- New native functions or packages need a stand-in in `shims/` (and in `metro.config.js`).
- New stored settings can be filled in `shims/seed.js`.
- `python3 tools/preview/sheet.py out.png a.png b.png:0:900` puts pictures side by side (needs Pillow, in a venv).
- `node tools/preview/keys.js` lists texts without a translation and texts nobody uses.
- `adjustsFontSizeToFit` does nothing in a browser, so such a text can show as `CUT` here and fit on a phone.
