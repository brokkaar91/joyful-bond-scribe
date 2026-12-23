// node tools/preview/site-shots.js <lang,lang> [name,name]
// The phone pictures on the website, taken from the app itself (780 x 1688, the share
// card 720 x 1280), straight into website/src/assets/screens/<lang>/. Run build.py first,
// two languages per command, and look at the result before committing.
// The Play Store pictures use the same screens: OUT_DIR, DPR=3 and LETTERS=1 (docs/store/source/README.md).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const DIST = (process.env.PREVIEW_DIR ?? '/tmp/screenlimit-preview') + '/dist';
const OUT = path.resolve(process.env.OUT_DIR ?? path.join(__dirname, '../../website/src/assets/screens'));
const DPR = Number(process.env.DPR ?? 2);
const LETTERS = process.env.LETTERS === '1' ? '&letters=1' : '';
const types = { '.js': 'text/javascript', '.html': 'text/html', '.ttf': 'font/ttf', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  let f = path.join(DIST, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
const IG = 'package=com.instagram.android&label=Instagram', TT = 'package=com.zhiliaoapp.musically&label=TikTok';
const until = new Date('2026-12-21T17:00:00+01:00').getTime();
const NIGHT = '2026-12-21T23:22:00+01:00', EVE = '2026-12-21T19:12:00+01:00', DAY = '2026-12-21T14:46:00+01:00';
const base = 'premium=1&apps=4&days=40';
const SHOTS = {
  pause: { at: DAY, url: `/pause/pause?demo=1&${base}`, wait: 9500 },
  doomscroll: { at: DAY, url: `/pause/doomscroll?${TT}&minutes=15&loops=1&meters=84&${base}`, wait: 6500 },
  strict: { at: DAY, url: `/pause/hard-block?${IG}&blockLabel=__STUDY__&source=deep-pause&until=${until}&${base}`, wait: 8500 },
  today: { at: EVE, url: `/today?${base}`, wait: 3000 },
  insights: { at: EVE, url: `/week?${base}`, wait: 3500 },
  blocks: { at: EVE, url: `/blocks?${base}`, wait: 2500 },
  timers: { at: DAY, url: `/onboarding/timers?${base}`, wait: 3000 },
  storyhour: { at: EVE, url: `/week-story?demo=1&${base}`, wait: 3500 },
  challenge: { at: EVE, url: `/challenge?challenge=4&${base}`, wait: 2500 },
  invite: { at: EVE, url: `/invite?demo=1&${base}`, wait: 2500 },
  // Only for the Play Store; the site shows the pause by day.
  night: { at: NIGHT, url: `/pause/doomscroll?demo=1&${TT}&minutes=15&loops=2&meters=84&late=1&alarm=07:30&${base}`, wait: 8500, label: '23:22', store: true },
  sharecard: { at: EVE, url: `/week-story?demo=1&card=1&${base}`, wait: 2500, size: [360, 640] },
};
const STUDY = { en: 'Study', nl: 'Studeren', de: 'Lernen', fr: 'Révisions' };
(async () => {
  const langs = (process.argv[2] ?? 'en').split(','), names = process.argv[3] ? process.argv[3].split(',') : Object.keys(SHOTS).filter((n) => !SHOTS[n].store);
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  const b = await chromium.launch();
  const queue = langs.flatMap((l) => names.map((n) => [l, n]));
  async function worker() {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const [lang, name] = job, s = SHOTS[name];
      const [w, h] = s.size ?? [390, 844];
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: DPR, timezoneId: 'Europe/Amsterdam', locale: { nl: 'nl-NL', de: 'de-DE', fr: 'fr-FR', en: 'en-GB' }[lang] });
      const page = await ctx.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push(e.message.split('\n')[0]));
      await page.clock.install({ time: new Date(s.at) });
      await page.goto(`http://localhost:${port}${s.url.replace('__STUDY__', encodeURIComponent(STUDY[lang]))}&lang=${lang}${LETTERS}`);
      await page.waitForTimeout(s.wait);
      // The real pause says "ScreenLimit" where the try-out says "ScreenLimit · preview".
      await page.evaluate((label) => {
        const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = it.nextNode(); n; n = it.nextNode()) if (/^ScreenLimit · /.test(n.data)) n.data = label;
      }, s.label ?? 'ScreenLimit');
      fs.mkdirSync(`${OUT}/${lang}`, { recursive: true });
      await page.screenshot({ path: `${OUT}/${lang}/${name}.jpg`, type: 'jpeg', quality: 88 });
      if (errs.length) console.log(lang, name, 'ERR', errs[0]);
      await ctx.close();
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker));
  await b.close(); server.close();
  console.log('done', langs.join(','), names.length);
})();
