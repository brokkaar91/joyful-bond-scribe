# Store images, regenerated

The screenshots and feature graphics in `docs/store/` come from these two scripts.
Change a caption or a number in `build.py` (English and Dutch text sit together in `T`), then:

```
cd docs/store/source
npm i --no-save @fontsource/bricolage-grotesque@5.1.0 @fontsource/dm-sans@5.1.0 playwright
python3 build.py && node export.js
```

`out/en/01.jpg … 08.jpg` and `out/nl/…` are the 1080 × 1920 screenshots (cut from one panorama;
1, 2 and 3 form one picture), `out/feature-en.jpg` and `out/feature-nl.jpg` the 1024 × 500 feature
graphics. Copy them over the files in `docs/store/`. `out/` and `node_modules/` are not committed.
