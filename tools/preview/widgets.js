// Draws both home-screen widgets from their real code, in four languages, several sizes, and with
// normal and large system text, and lists every text that gets cut off. No phone needed.
//
//   NODE_PATH=$(npm root -g) node tools/preview/widgets.js <outdir>     → <outdir>/timeleft.png, states.png, large.png, screentime.png
//   … node tools/preview/widgets.js <outdir> assets                     → also the pictures Android shows when you add a widget
//
// Uses esbuild from website/node_modules and Android's own font (Roboto, downloaded once to <outdir>).
// It follows Android's layout rules closely, but a real phone has the last word.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { chromium } = require('playwright');

const { esc, html } = require('./shims/widget-html');

const REPO = path.resolve(__dirname, '../..');
const esbuild = require(path.join(REPO, 'website/node_modules/esbuild'));
const OUT = path.resolve(process.argv[2] || 'widget-pictures');
const ROBOTO = 'https://github.com/googlefonts/roboto-3-classic/releases/download/v3.011/Roboto_v3.011.zip';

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
// Without the phone's own icons: the built-in ones stand in.
const icons = {};
const NOW = new Date(2026, 11, 24, 20, 6);
const LATE = new Date(2026, 11, 24, 23, 6);
const D = { day: 30, stretch: 10, from: 22.5, early: null, times: null, longer: false, lock: false };
// Four apps with an agreement, and what is left of it in the evening.
const APPS = [['com.instagram.android', 'Instagram', 30, 18], ['com.zhiliaoapp.musically', 'TikTok', 20, 0], ['com.google.android.youtube', 'YouTube', 60, 44], ['com.snapchat.android', 'Snapchat', null, null]];
const state = (apps, plans = []) => ({ day: '2026-12-24', apps: apps.map(([pkg, label, day, left]) => ({ pkg, label, deal: { ...D, day }, left: left === null ? null : left * 60000, up: left === 0 })), plans, skips: {} });
const plan = (packages) => ({ id: 'p', label: { nl: 'Studeren', de: 'Hausaufgaben', fr: 'Révisions' }[globalThis.LANG] ?? 'Homework', days: [0, 1, 2, 3, 4, 5, 6], fromHour: 19, toHour: 21.5, packages, unbreakable: false, enabled: true });
const quiet = (minutes) => ({ startedAt: NOW.getTime() - 6 * 60000, endsAt: NOW.getTime() + minutes * 60000 });
const main = (s, widthDp, heightDp, span = null, at = NOW) => tree(TimeLeftWidget({ left: leftView(s, at), icons, bar: barOf(s, span, at.getTime()), widthDp, heightDp }));
for (const scale of [1, 1.3]) {
  globalThis.SCALE = scale;
  for (const lang of ['en', 'nl', 'de', 'fr']) {
    setLanguage(lang);
    globalThis.LANG = lang;
    for (const [style, width, week] of [['number', 130, WEEK], ['number', 150, WEEK], ['number', 172, WEEK], ['number', 150, LONG], ['week', 300, WEEK], ['week', 338, WEEK]])
      screentime.push({ name: [lang, style, width, 'text x' + scale].join(' '), row: lang + scale, width, height: style === 'week' ? 164 : 192, tree: tree(ScreenTimeWidget({ view: screenTimeView(week, 142), style, widthDp: width })) });
    const add = (list, what, width, height, s, ...more) => list.push({ name: [lang, what, width + 'x' + height, 'text x' + scale].join(' '), row: lang + scale, width, height, tree: main(s, width, height, ...more) });
    // The size it is placed in: one row.
    add(timeleft, 'evening', 320, 84, state(APPS));
    add(timeleft, 'hours', 320, 84, state([['com.instagram.android', 'Instagram', 120, 104], ['com.zhiliaoapp.musically', 'TikTok', 90, 90], ['com.google.android.youtube', 'YouTube', 180, 171], ['com.snapchat.android', 'Snapchat', 60, 7]]));
    add(timeleft, 'quiet runs', 320, 84, state(APPS), quiet(24));
    add(timeleft, 'set time for all', 320, 84, state(APPS, [plan(['*'])]));
    add(timeleft, 'set time for two', 320, 84, state(APPS, [plan([APPS[0][0], APPS[2][0]])]));
    add(timeleft, 'at night', 320, 84, state(APPS), null, LATE);
    add(timeleft, 'no apps', 320, 84, state([]));
    add(timeleft, 'high row', 344, 104, state(APPS));
    add(timeleft, 'high row, quiet', 344, 104, state(APPS), quiet(114));
    add(states, 'one app', 320, 84, state(APPS.slice(0, 1)));
    add(states, 'one app, nearly up', 320, 84, state([['com.instagram.android', 'Instagram', 30, 3]]));
    add(states, 'one app, used up', 320, 84, state(APPS.slice(1, 2)));
    add(states, 'one app, no maximum', 344, 104, state(APPS.slice(3)));
    add(states, 'one app, night', 320, 84, state(APPS.slice(0, 1)), null, LATE);
    add(states, 'low', 300, 58, state(APPS));
    add(states, 'low, quiet', 300, 58, state(APPS), quiet(24));
    add(states, 'three wide', 236, 84, state(APPS));
    add(states, 'three wide, quiet', 236, 84, state(APPS), quiet(114));
    add(states, 'two wide', 160, 84, state(APPS));
    // Made higher: two rows.
    add(large, 'evening', 320, 164, state(APPS));
    add(large, 'one app, hours', 320, 164, state([['com.instagram.android', 'Instagram', 120, 104]]));
    add(large, 'quiet runs', 320, 164, state(APPS), quiet(24));
    add(large, 'one app', 333, 179, state(APPS.slice(0, 1)));
    add(large, 'one app, narrow', 250, 160, state(APPS.slice(0, 1)), quiet(114));
    add(large, 'narrow', 250, 160, state(APPS.slice(0, 3)));
    add(large, 'at night', 320, 164, state(APPS), null, LATE);
    add(large, 'no apps', 250, 160, state([]));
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

function fonts() {
  const dir = path.join(OUT, 'roboto');
  if (!fs.existsSync(path.join(dir, 'Roboto-Black.ttf'))) {
    fs.mkdirSync(dir, { recursive: true });
    execFileSync('curl', ['-sfL', '--retry', '3', '-o', path.join(dir, 'roboto.zip'), ROBOTO]);
    execFileSync('python3', ['-I', '-c', 'import sys, zipfile\nz = zipfile.ZipFile(sys.argv[1] + "/roboto.zip")\nfor w in ("Regular", "Bold", "Black"): open(f"{sys.argv[1]}/Roboto-{w}.ttf", "wb").write(z.read(f"android/static/Roboto-{w}.ttf"))', dir]);
  }
  return [[400, 'Regular'], [700, 'Bold'], [800, 'Black']]
    .map(([w, n]) => `@font-face{font-family:Roboto;font-weight:${w};src:url(data:font/ttf;base64,${fs.readFileSync(path.join(dir, `Roboto-${n}.ttf`)).toString('base64')})}`).join('');
}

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
        return t.scrollHeight > t.clientHeight + 3 || t.scrollWidth > t.clientWidth + 1 || r.right > box.right - 13 || r.bottom > box.bottom - (box.height < 70 ? 5 : 10);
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
