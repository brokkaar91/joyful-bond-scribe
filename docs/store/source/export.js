// Exports the Play Store images: eight 1080x1920 screenshots per language
// (cut from one 4320x960 panorama at 2x) and a 1024x500 feature graphic.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, 'out');

(async () => {
  const browser = await chromium.launch();
  for (const lang of ['en', 'nl', 'de', 'fr']) {
    fs.mkdirSync(path.join(OUT, lang), { recursive: true });
    const ctx = await browser.newContext({ viewport: { width: 4320, height: 960 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto('file://' + path.join(OUT, `panorama-${lang}.html`));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    for (let i = 0; i < 8; i++) {
      await page.screenshot({
        path: path.join(OUT, lang, `0${i + 1}.jpg`),
        type: 'jpeg', quality: 92,
        clip: { x: 540 * i, y: 0, width: 540, height: 960 },
      });
    }
    await ctx.close();

    const small = await browser.newContext({ viewport: { width: 4320, height: 960 }, deviceScaleFactor: 0.5 });
    const sp = await small.newPage();
    await sp.goto('file://' + path.join(OUT, `panorama-${lang}.html`));
    await sp.evaluate(() => document.fonts.ready);
    await sp.waitForTimeout(300);
    await sp.screenshot({ path: path.join(OUT, `preview-${lang}.jpg`), type: 'jpeg', quality: 85 });
    await small.close();

    const fctx = await browser.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
    const fp = await fctx.newPage();
    await fp.goto('file://' + path.join(OUT, `feature-${lang}.html`));
    await fp.evaluate(() => document.fonts.ready);
    await fp.waitForTimeout(300);
    await fp.screenshot({ path: path.join(OUT, `feature-${lang}.jpg`), type: 'jpeg', quality: 95 });

    // The website's share image (WhatsApp, LinkedIn, X): the same banner at 1200x630.
    const octx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    const op = await octx.newPage();
    await op.goto('file://' + path.join(OUT, `feature-${lang}.html`));
    await op.evaluate(() => document.fonts.ready);
    await op.addStyleTag({ content: 'html,body{background:#070A12;width:1200px;height:630px;overflow:hidden} body>div{transform:scale(1.26);transform-origin:0 0}' });
    await op.waitForTimeout(300);
    await op.screenshot({ path: path.join(OUT, `og-${lang}.png`), type: 'png' });
    await octx.close();
    await fctx.close();
  }
  await browser.close();
  console.log('done');
})();
