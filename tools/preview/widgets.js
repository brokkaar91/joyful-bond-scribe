// Draws both home-screen widgets from their real code, in four languages, several sizes, and with
// normal and large system text, and lists every text that gets cut off. No phone needed.
//
//   NODE_PATH=$(npm root -g) node tools/preview/widgets.js <outdir>     → <outdir>/timeleft.png, states.png, large.png, screentime.png
//   … node tools/preview/widgets.js <outdir> assets                     → also the pictures Android shows when you add a widget
//
// Uses esbuild from website/node_modules and the letters in assets/fonts.
// It follows Android's layout rules closely, but a real phone has the last word.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { chromium } = require('playwright');

const { esc, html } = require('./shims/widget-html');

const REPO = path.resolve(__dirname, '../..');
const esbuild = require(path.join(REPO, 'website/node_modules/esbuild'));
const OUT = path.resolve(process.argv[2] || 'widget-pictures');

const STUBS = {
  'react-native': 'export const Platform = { OS: "android" }; export const PixelRatio = { getFontScale: () => globalThis.SCALE };',
  'react-native-android-widget': "export const FlexWidget = 'FlexWidget', TextWidget = 'TextWidget', SvgWidget = 'SvgWidget', ImageWidget = 'ImageWidget', OverlapWidget = 'OverlapWidget', requestWidgetUpdate = () => {};",
  '@react-native-async-storage/async-storage': 'export default {};',
};

const ENTRY = `
import { setLanguage } from '@/i18n';
import { screenTimeView } from '@/lib/screenTimeWidget';
import { ScreenTimeWidget } from '@/widgets/ScreenTimeWidget';
import { TimeLeftWidget } from '@/widgets/TimeLeftWidget';
import { barOf, leftView } from '@/lib/timeLeft';
import { widgetTree as tree } from './tools/preview/shims/widget-html';
const day = (key, total) => ({ key, perPackage: {}, total });
const WEEK = [171, 155, 118, 131, 96, 102, 108].map((m, i) => day('2026-12-' + (18 + i), m));
const LONG = [...WEEK.slice(0, 6), day('2026-12-24', 643)];
const screentime = [], timeleft = [], states = [], large = [];
const NOW = new Date(2026, 11, 24, 20, 6);
const LATE = new Date(2026, 11, 24, 23, 6);
const D = { day: 60, stretch: 10, from: 22.5, till: 7, times: null, lock: false, own: {} };
// The agreement in the evening: so many minutes left of so many (null: without a maximum), and the days in a row.
const state = (left, day = 60, more = {}) => ({ day: '2026-12-24', apps: ['a', 'b', 'c'], deal: { ...D, day }, left: left === null ? null : left * 60000, up: left === 0, plans: [], skips: {}, streak: 5, skin: 'classic', ...more });
const plan = { id: 'p', label: { nl: 'Studeren', de: 'Hausaufgaben', fr: 'Révisions' }[globalThis.LANG] ?? 'Homework', days: [0, 1, 2, 3, 4, 5, 6], fromHour: 19, toHour: 21.5, packages: ['*'], unbreakable: false, enabled: true };
const quiet = (minutes) => ({ startedAt: NOW.getTime() - 6 * 60000, endsAt: NOW.getTime() + minutes * 60000 });
const main = (s, widthDp, heightDp, span = null, at = NOW) => tree(TimeLeftWidget({ left: leftView(s, at), streak: s.streak, skin: s.skin, bar: barOf(s, span, at.getTime()), widthDp, heightDp }));
for (const scale of [1, 1.3]) {
  globalThis.SCALE = scale;
  for (const lang of ['en', 'nl', 'de', 'fr']) {
    setLanguage(lang);
    globalThis.LANG = lang;
    for (const [style, width, week] of [['number', 130, WEEK], ['number', 150, WEEK], ['number', 172, WEEK], ['number', 150, LONG], ['week', 300, WEEK], ['week', 338, WEEK]])
      screentime.push({ name: [lang, style, width, 'text x' + scale].join(' '), row: lang + scale, width, height: style === 'week' ? 164 : 192, tree: tree(ScreenTimeWidget({ view: screenTimeView(week, 142), style, widthDp: width })) });
    const add = (list, what, width, height, s, ...more) => list.push({ name: [lang, what, width + 'x' + height, 'text x' + scale].join(' '), row: lang + scale, width, height, tree: main(s, width, height, ...more) });
    // The size it is placed in: one row.
    add(timeleft, 'evening', 320, 84, state(54));
    add(timeleft, 'hours', 320, 84, state(104, 120, { streak: 28, skin: 'sunset' }));
    add(timeleft, 'nearly up', 320, 84, state(7));
    add(timeleft, 'used up', 320, 84, state(0));
    add(timeleft, 'quiet runs', 320, 84, state(54), quiet(24));
    add(timeleft, 'set time for all', 320, 84, state(54, 60, { plans: [plan] }));
    add(timeleft, 'at night', 320, 84, state(54), null, LATE);
    add(timeleft, 'no maximum', 320, 84, state(null, null, { streak: 0 }));
    add(timeleft, 'no apps', 320, 84, state(54, 60, { apps: [] }));
    add(states, 'high row', 344, 104, state(54));
    add(states, 'high row, quiet', 344, 104, state(54), quiet(114));
    add(states, 'low', 300, 58, state(54));
    add(states, 'low, quiet', 300, 58, state(54), quiet(24));
    add(states, 'low, night', 300, 58, state(54), null, LATE);
    add(states, 'three wide', 236, 84, state(54));
    add(states, 'three wide, quiet', 236, 84, state(54), quiet(114));
    add(states, 'three wide, up', 236, 84, state(0));
    add(states, 'two wide', 160, 84, state(54));
    // Made higher: two rows.
    add(large, 'evening', 320, 164, state(54));
    add(large, 'hours', 320, 164, state(104, 120, { streak: 112, skin: 'night' }));
    add(large, 'quiet runs', 320, 164, state(54), quiet(24));
    add(large, 'narrow', 250, 160, state(54));
    add(large, 'narrow, quiet', 250, 160, state(54), quiet(114));
    add(large, 'used up', 333, 179, state(0));
    add(large, 'at night', 320, 164, state(54), null, LATE);
    add(large, 'no apps', 250, 160, state(54, 60, { apps: [] }));
  }
}
globalThis.RESULT = { timeleft, states, large, screentime };
`;

async function trees() {
  const file = (p) => ['.ts', '.tsx', '/index.ts', '/index.tsx', ''].map((e) => p + e).find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
  const { outputFiles } = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: REPO, loader: 'tsx' },
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic', nodePaths: [path.join(REPO, 'node_modules')], logLevel: 'error',
    plugins: [{
      name: 'app',
      setup(b) {
        b.onResolve({ filter: /^@\// }, (a) => ({ path: file(path.join(REPO, 'src', a.path.slice(2))) }));
        b.onResolve({ filter: /^[a-z@]/ }, (a) => (a.path in STUBS ? { path: a.path, namespace: 'stub' } : undefined));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: STUBS[a.path], loader: 'js' }));
      },
    }],
  });
  const sandbox = { require, process, console, module: { exports: {} } };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(outputFiles[0].text, sandbox);
  return sandbox.RESULT;
}

/** The letters that go into the app for the widgets (tools/turtle/fonts.py). */
const fonts = () => ['TurtleRound', 'TurtleText'].map((n) => `@font-face{font-family:${n};src:url(data:font/ttf;base64,${fs.readFileSync(path.join(REPO, `assets/fonts/${n}.ttf`)).toString('base64')})}`).join('');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const face = fonts();
  const all = await trees();
  const browser = await chromium.launch();
  let cut = 0;
  for (const [name, widgets] of Object.entries(all)) {
    const page = await browser.newPage({ viewport: { width: 3100, height: 900 } });
    const rows = [...new Set(widgets.map((w) => w.row))].map((r) => `<div style="display:flex;gap:10px;margin:8px;align-items:flex-start">${widgets.filter((w) => w.row === r).map((w) => `<div class="widget" title="${esc(w.name)}" style="width:${w.width}px;height:${w.height}px;flex-shrink:0">${html(w.tree, w.row.endsWith('1.3') ? 1.3 : 1)}</div>`).join('')}</div>`);
    await page.setContent(`<style>${face}body{margin:0;background:#5b6472}</style>${rows.join('')}`);
    await page.evaluate(() => document.fonts.ready);
    const found = await page.evaluate(() => [...document.querySelectorAll('.widget')].flatMap((w) => {
      const box = w.getBoundingClientRect();
      return [...w.querySelectorAll('.text')].filter((t) => {
        const r = t.getBoundingClientRect();
        return t.scrollHeight > t.clientHeight + 3 || t.scrollWidth > t.clientWidth + 1 || r.right > box.right - 10 || r.bottom > box.bottom - 3;
      }).map((t) => `${w.title}: ${t.title}`);
    }));
    await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
    console.log(`${name}: ${widgets.length} drawn, ${found.length} cut off`);
    for (const f of found) console.log(`  ${f}`);
    cut += found.length;
  }
  // The pictures Android shows in its list of widgets (app.config.ts), in English and at three times the size.
  if (process.argv[3]) {
    for (const [file, w] of [['widget-timeleft-preview.png', all.timeleft[0]], ['widget-screentime-preview.png', all.screentime[2]]]) {
      const page = await browser.newPage({ viewport: { width: w.width, height: w.height }, deviceScaleFactor: 3 });
      await page.setContent(`<style>${face}body{margin:0;background:transparent}</style><div style="width:${w.width}px;height:${w.height}px">${html(w.tree, 1)}</div>`);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(process.argv[3], file), omitBackground: true });
      console.log(`${file}: ${w.width}x${w.height} dp`);
    }
  }
  await browser.close();
  process.exit(cut ? 1 : 0);
})();
