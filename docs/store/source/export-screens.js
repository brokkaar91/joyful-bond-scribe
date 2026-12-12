// Exports the website phone screens: 780 x 1688 JPEGs into out/web/<lang>/<name>.jpg.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, 'out', 'web');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith('.html'))) {
    const [lang, name] = file.replace('.html', '').split('-');
    fs.mkdirSync(path.join(DIR, lang), { recursive: true });
    await page.goto('file://' + path.join(DIR, file));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(DIR, lang, `${name}.jpg`), type: 'jpeg', quality: 90 });
  }
  await browser.close();
  console.log('done');
})();
