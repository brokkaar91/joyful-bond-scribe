// node tools/preview/shot.js <outdir> <width> <query> <route> [route…]
// Opens each route of the browser build on a phone-sized screen, saves the whole
// screen as one picture, and reports errors, cut-off texts, texts outside the
// screen or their card, and buttons that are too small to tap. `/today@@Focus@@Nacht` opens a route and
// then taps those buttons, one after the other.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const [, , out, widthArg, query, ...routes] = process.argv;
const width = Number(widthArg);
const HEIGHT = Number(process.env.HEIGHT ?? 780);
const DIST = (process.env.PREVIEW_DIR ?? '/tmp/screenlimit-preview') + (process.env.PHONE === 'iphone' ? '/dist-iphone' : '/dist');
const types = { '.js': 'text/javascript', '.html': 'text/html', '.ttf': 'font/ttf', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  let f = path.join(DIST, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
// TEXT=1.35: as if the phone is set to larger text. 1.35 is the largest ordinary size on an iPhone, 2 the largest on Android.
const larger = (k) => {
  const texts = [...document.querySelectorAll('[dir="auto"], [dir="auto"] span, input')].map((el) => [el, getComputedStyle(el)].map((x, i) => (i ? [x.fontSize, x.lineHeight] : x)));
  for (const [el, sizes] of texts) sizes.forEach((v, i) => { if (parseFloat(v)) el.style.setProperty(i ? 'line-height' : 'font-size', `${parseFloat(v) * k}px`, 'important'); });
};
(async () => {
  fs.mkdirSync(out, { recursive: true });
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  const b = await chromium.launch();
  const params = new URLSearchParams(query);
  const lang = params.get('lang') ?? 'nl';
  const locale = params.get('locale') ?? { nl: 'nl-NL', de: 'de-DE', fr: 'fr-FR', en: 'en-GB' }[lang];
  const at = params.get('at') ?? '2026-12-21T14:30:00';
  const queue = [...routes];
  const report = [];
  async function worker() {
    const ctx = await b.newContext({ viewport: { width, height: HEIGHT }, locale, timezoneId: 'Europe/Amsterdam', deviceScaleFactor: Number(process.env.DPR ?? 1), reducedMotion: process.env.MOTION ? 'no-preference' : 'reduce' });
    for (let route = queue.shift(); route; route = queue.shift()) {
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push('PAGE ' + e.message.split('\n')[0]));
      page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text().split('\n')[0].slice(0, 200)); });
      await page.clock.setFixedTime(new Date(at));
      const [path0, ...clicks] = route.split('@@');
      const sep = route.includes('?') ? '&' : '?';
      await page.goto(`http://localhost:${port}${path0}${sep}${query}`);
      // On a phone a text in a row keeps its width unless it is told to shrink. A browser would shrink it.
      await page.addStyleTag({ content: ':where([dir="auto"]) { flex-shrink: 0; max-width: 100%; }' });
      await page.waitForTimeout(Number(process.env.WAIT ?? 1800));
      if (process.env.TEXT) await page.evaluate(larger, Number(process.env.TEXT));
      for (const label of clicks) {
        const target = page.getByRole('button', { name: label }).or(page.getByRole('switch', { name: label })).or(page.getByRole('checkbox', { name: label })).last();
        await target.click({ timeout: 3000 }).catch((e) => errors.push('CLICK ' + label + ': ' + e.message.split('\n')[0]));
        await page.waitForTimeout(500);
      }
      const h = await page.evaluate(() => {
        let max = 0;
        for (const el of document.querySelectorAll('div')) {
          const s = getComputedStyle(el);
          if ((s.overflowY === 'auto' || s.overflowY === 'scroll') && el.clientHeight > 300) max = Math.max(max, el.scrollHeight - el.clientHeight);
        }
        return max;
      });
      if (h > 0 && !process.env.NOGROW) { await page.setViewportSize({ width, height: Math.min(HEIGHT + h, 6000) }); await page.waitForTimeout(350); }
      const found = await page.evaluate((w) => {
        const cut = [], outside = [], small = [], over = [];
        const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
        for (const el of document.querySelectorAll('[dir="auto"], span')) {
          if (!visible(el) || !el.textContent.trim()) continue;
          const r = el.getBoundingClientRect(), s = getComputedStyle(el);
          if (s.overflow === 'hidden' && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2)) cut.push(el.textContent.slice(0, 60));
          if (r.right > w + 1 || r.left < -1) outside.push(el.textContent.slice(0, 60));
          // Its card, unless something in between scrolls or cuts it off.
          for (let up = el.parentElement; up; up = up.parentElement) {
            const u = getComputedStyle(up);
            if (u.overflowX !== 'visible' || u.position === 'absolute') break;
            if (parseFloat(u.borderRightWidth) > 0) {
              const by = Math.round(r.right - up.getBoundingClientRect().right);
              if (by > -4) over.push(`${el.textContent.slice(0, 60)} (${by} px)`);
              break;
            }
          }
        }
        for (const el of document.querySelectorAll('[role="button"], button, [role="link"], [role="switch"], [role="checkbox"], [role="radio"]')) {
          if (!visible(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.height < 40 || r.width < 40) small.push(`${(el.getAttribute('aria-label') ?? el.textContent).slice(0, 40)} ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
        return { over: [...new Set(over)], cut: [...new Set(cut)], outside: [...new Set(outside)], small: [...new Set(small)], text: document.body.innerText.length };
      }, width);
      const name = (route.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home');
      await page.screenshot({ path: path.join(out, `${name}.png`) });
      report.push({ route, errors: [...new Set(errors)].slice(0, 5), ...found });
      await page.close();
    }
    await ctx.close();
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  await b.close();
  server.close();
  for (const r of report.sort((a, z) => a.route.localeCompare(z.route))) {
    const notes = [];
    if (r.errors.length) notes.push('ERR ' + r.errors.join(' || '));
    if (r.cut.length) notes.push('CUT ' + r.cut.join(' | '));
    if (r.outside.length) notes.push('OUT ' + r.outside.join(' | '));
    if (r.over.length) notes.push('OVER ITS CARD ' + r.over.join(' | '));
    if (r.small.length && process.env.SMALL) notes.push('SMALL ' + r.small.join(' | '));
    if (r.text < 40) notes.push('NEARLY EMPTY');
    console.log(r.route + (notes.length ? '\n   ' + notes.join('\n   ') : '  ok'));
  }
})().catch((e) => { console.error(e); process.exit(1); });
