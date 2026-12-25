# Store images, regenerated

The screenshots and feature graphics in `docs/store/` are made here. The phones in them show **the app itself**
(taken by `tools/preview`), never a drawing of it. The words around the phones sit in `T` in `build.py`, in English,
Dutch, German and French. Run this from the repo root after a change in the app, a name or a slogan:

```
export NODE_PATH=$(npm root -g)
python3 tools/preview/build.py
S="today,insights,pause,doomscroll,night,blocks"
export OUT_DIR=docs/store/source/out/shots DPR=3 LETTERS=1
node tools/preview/site-shots.js en,nl $S & node tools/preview/site-shots.js de,fr $S & wait

cd docs/store/source
npm i --no-save @fontsource/bricolage-grotesque@5.1.0 @fontsource/dm-sans@5.1.0
python3 build.py && node export.js
```

`LETTERS=1` puts first letters where the app shows other companies' logos: no Instagram or TikTok logo in the store.
Check that the numbers in the labels (`dur(...)`, "15 min", "22:30") still match the screens.

`out/en/01.jpg … 08.jpg`, `out/nl/…`, `out/de/…` and `out/fr/…` are the 1080 × 1920 screenshots (cut from one panorama;
1, 2 and 3 form one picture), `out/feature-en.jpg`, `-nl`, `-de` and `-fr` the 1024 × 500 feature
graphics, and `out/og-en.png` … the website's share images (1200 × 630). Copy the store images over the
files in `docs/store/` and the share images over `website/public/og-*.png`. `out/` and `node_modules/` are not committed.

The phone pictures on the website come from the same tool: `tools/preview/README.md`.
