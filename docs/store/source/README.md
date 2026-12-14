# Store images, regenerated

The screenshots and feature graphics in `docs/store/` come from these two scripts.
Change a caption or a number in `build.py` (English, Dutch, German and French text sit together in `T`), then:

```
cd docs/store/source
npm i --no-save @fontsource/bricolage-grotesque@5.1.0 @fontsource/dm-sans@5.1.0 playwright
python3 build.py && node export.js
```

`out/en/01.jpg … 08.jpg`, `out/nl/…`, `out/de/…` and `out/fr/…` are the 1080 × 1920 screenshots (cut from one panorama;
1, 2 and 3 form one picture), `out/feature-en.jpg`, `-nl`, `-de` and `-fr` the 1024 × 500 feature
graphics, and `out/og-en.png` … the website's share images (1200 × 630). Copy the store images over the
files in `docs/store/` and the share images over `website/public/og-*.png`. `out/` and `node_modules/` are not committed.

## Website screens

The phone screens on the website (`website/src/assets/screens/{en,nl}/pause.jpg`, `today.jpg`,
`doomscroll.jpg`, `blocks.jpg`) come from the same templates, so the site and the store always show
the same app. After a change in `build.py`:

```
python3 screens.py && node export-screens.js
```

Copy `out/web/en/*.jpg` and `out/web/nl/*.jpg` over the files in `website/src/assets/screens/en/` and `nl/`.
