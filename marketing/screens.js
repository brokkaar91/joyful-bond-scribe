/**
 * Photographs the real app, in both languages, for the store page, the website and the clips.
 *   python3 tools/preview/build.py && NODE_PATH=$(npm root -g) node marketing/screens.js "$PREVIEW_DIR/dist" <out> [nl,en] [name,name]
 * Always the same example: Nitro, three apps, 33 days in, a Friday in April.
 */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [, , DIST, OUT, langs = 'nl,en', only = ''] = process.argv;
const DAY = '2027-04-16', IG = 'com.instagram.android';
const base = 'premium=1&apps=3&plans=0&seen=1&instead=read,walk,tea&name=Nitro';
/** name: [route, query, what to do first] */
const SCREENS = {
  today: ['/today', `at=${DAY}T13:30:00&look=light`],
  deal: ['/deal', `at=${DAY}T13:30:00&look=light&agree=60`],
  race: ['/race', `at=${DAY}T13:30:00&look=light`],
  week: ['/week', `at=${DAY}T13:30:00&look=light`],
  ask: ['/pause/deal?demo=ask', `at=${DAY}T13:30:00&look=light`],
  enough: ['/pause/deal?demo=more', `at=${DAY}T13:30:00&look=light`],
  used: ['/pause/deal?demo=used', `at=${DAY}T18:30:00&look=dark`],
  turtle: ['/pause/deal?demo=quiet', `at=${DAY}T17:10:00&look=dark`],
  night: ['/pause/deal?demo=night', `at=${DAY}T00:14:00&look=dark`],
  bed: ['/today', `at=${DAY}T20:45:00&look=dark`],
  raceNight: ['/race', `at=${DAY}T20:45:00&look=dark`],
  // You walk away, and the shells come in: that takes a second and a half, so it is caught halfway.
  walked: ['/today', `at=${DAY}T13:30:00&look=light&instead=read`, async (p) => {
    await p.evaluate((x) => window.phone.open(x), IG); await p.waitForTimeout(900);
    await p.getByRole('button', { name: /Ga lezen|Read a book/ }).last().click(); await p.waitForTimeout(650);
  }],
};
const types = { '.js': 'text/javascript', '.html': 'text/html', '.ttf': 'font/ttf', '.png': 'image/png', '.json': 'application/json', '.wasm': 'application/wasm' };
const srv = http.createServer((q, r) => { let f = path.join(DIST, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html'); r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise((r) => srv.listen(0, r));
  const b = await chromium.launch(), at = `http://localhost:${srv.address().port}`;
  const jobs = langs.split(',').flatMap((lang) => Object.entries(SCREENS).filter(([n]) => !only || only.split(',').includes(n)).map(([n, s]) => ({ lang, n, s })));
  async function worker() {
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      const [route, q, first] = j.s;
      const ctx = await b.newContext({ viewport: { width: 380, height: 800 }, deviceScaleFactor: Number(process.env.DPR ?? 3), locale: j.lang === 'nl' ? 'nl-NL' : 'en-US', timezoneId: 'Europe/Amsterdam', reducedMotion: 'reduce' });
      const p = await ctx.newPage(); p.setDefaultTimeout(9000); await p.clock.setFixedTime(new Date(`${/at=([^&]+)/.exec(q)[1]}Z`));
      const said = j.lang === 'en' ? '&locale=en-US' : '';
      await p.goto(`${at}${route}${route.includes('?') ? '&' : '?'}lang=${j.lang}${said}&${base}&${q}`, { timeout: 40000 }); await p.waitForTimeout(2600);
      if (first) await first(p);
      // The word that marks a demo is only for us.
      await p.evaluate(() => { for (const e of document.querySelectorAll('div')) if (e.children.length === 0 && /^(voorbeeld|preview)$/i.test(e.textContent.trim())) e.style.visibility = 'hidden'; });
      fs.mkdirSync(path.join(OUT, j.lang), { recursive: true });
      await p.screenshot({ path: path.join(OUT, j.lang, `${j.n}.png`) }); await ctx.close();
    }
  }
  await Promise.all([worker(), worker(), worker()]); await b.close(); srv.close(); console.log('klaar');
})().catch((e) => { console.error(e); process.exit(1); });
