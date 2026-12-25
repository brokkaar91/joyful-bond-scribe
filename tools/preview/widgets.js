// Draws both home-screen widgets from their real code, in four languages, several sizes, and with
// normal and large system text, and lists every text that gets cut off. No phone needed.
//
//   NODE_PATH=$(npm root -g) node tools/preview/widgets.js <outdir>     → <outdir>/timeleft.png, states.png, screentime.png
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
import { focusLeft, timeLeft } from '@/lib/timeLeft';
import { widgetTree as tree } from './tools/preview/shims/widget-html';
const day = (key, total) => ({ key, perPackage: {}, total });
const WEEK = [171, 155, 118, 131, 96, 102, 108].map((m, i) => day('2026-12-' + (18 + i), m));
const LONG = [...WEEK.slice(0, 6), day('2026-12-24', 643)];
const screentime = [], timeleft = [], states = [], turns = [];
// Four apps with a limit, and how much of it is used in the evening.
const APPS = [['com.instagram.android', 'Instagram', 45, 41], ['com.zhiliaoapp.musically', 'TikTok', 30, 30], ['com.google.android.youtube', 'YouTube', 60, 28], ['com.snapchat.android', 'Snapchat', 20, 14]];
const LONGER = APPS.map(([pkg, label, limit, used]) => [pkg, label, limit * 3, used]);
// Without the phone's own icons: the built-in ones stand in.
const icons = {};
const left = (apps, { kept = null, total = 0, fresh = false } = {}) => timeLeft({ day: '', total, kept, apps: apps.map(([pkg, label, limit]) => ({ pkg, label, limit })), used: Object.fromEntries(apps.map(([pkg, , , used]) => [pkg, fresh ? 0 : used])) });
const NOW = new Date(2026, 11, 24, 20, 6).getTime();
const running = (minutes) => focusLeft({ startedAt: NOW - 6 * 60000, endsAt: NOW + minutes * 60000 }, NOW);
const D = { times: 3, minutes: 10, from: 22.5, lock: true };
const TURNS = [['com.instagram.android', 'Instagram', 3, 1], ['com.zhiliaoapp.musically', 'TikTok', 2, 2], ['com.google.android.youtube', 'YouTube', 4, 1], ['com.snapchat.android', 'Snapchat', null, 6]];
const turnsOf = (apps, at = NOW, more = {}) => timeLeft({ day: '', total: 0, kept: null, apps: [], used: {}, turns: { day: '2026-12-24', apps: apps.map(([pkg, label, times, used]) => ({ pkg, label, deal: { ...D, times }, used, ...more })) } }, at);
const deals = (time, widthDp, heightDp, focus = null) => tree(TimeLeftWidget({ time, measured: true, icons, focus: focus && focusLeft(focus, NOW, true), deals: true, widthDp, heightDp }));
const quiet = (minutes) => ({ startedAt: NOW - 6 * 60000, endsAt: NOW + minutes * 60000 });
const LATE = new Date(2026, 11, 24, 23, 6).getTime();
const main = (time, widthDp, heightDp, focus = null, measured = true) => tree(TimeLeftWidget({ time, measured, icons, focus, widthDp, heightDp }));
for (const scale of [1, 1.3]) {
  globalThis.SCALE = scale;
  for (const lang of ['en', 'nl', 'de', 'fr']) {
    setLanguage(lang);
    for (const [style, width, week] of [['number', 130, WEEK], ['number', 150, WEEK], ['number', 172, WEEK], ['number', 150, LONG], ['week', 300, WEEK], ['week', 338, WEEK]])
      screentime.push({ name: [lang, style, width, 'text x' + scale].join(' '), row: lang + scale, width, height: style === 'week' ? 164 : 192, tree: tree(ScreenTimeWidget({ view: screenTimeView(week, 142), style, widthDp: width })) });
    const add = (list, what, width, height, picture) => list.push({ name: [lang, what, width + 'x' + height, 'text x' + scale].join(' '), row: lang + scale, width, height, tree: picture });
    add(timeleft, 'evening', 320, 164, main(left(APPS), 320, 164));
    add(timeleft, 'focus runs', 320, 164, main(left(APPS), 320, 164, running(24)));
    add(timeleft, 'long limits', 338, 190, main(left(LONGER), 338, 190, running(114)));
    add(timeleft, 'narrow', 250, 160, main(left(APPS), 250, 160));
    add(timeleft, 'narrow, focus runs', 250, 160, main(left(LONGER), 250, 160, running(114)));
    add(timeleft, 'low', 300, 118, main(left(APPS), 300, 118));
    add(turns, 'evening', 320, 164, deals(turnsOf(TURNS), 320, 164));
    add(turns, 'quiet runs', 320, 164, deals(turnsOf(TURNS), 320, 164, quiet(24)));
    add(turns, 'three, narrow', 250, 160, deals(turnsOf(TURNS.slice(0, 3)), 250, 160));
    add(turns, 'low', 300, 118, deals(turnsOf(TURNS), 300, 118));
    add(turns, 'one app', 333, 179, deals(turnsOf(TURNS.slice(0, 1)), 333, 179));
    add(turns, 'one app, narrow', 250, 160, deals(turnsOf(TURNS.slice(0, 1)), 250, 160, quiet(114)));
    add(turns, 'one app, no maximum', 320, 164, deals(turnsOf(TURNS.slice(3)), 320, 164));
    add(turns, 'one app, used up', 320, 164, deals(turnsOf(TURNS.slice(1, 2)), 320, 164));
    add(turns, 'at night', 320, 164, deals(turnsOf(TURNS, LATE), 320, 164));
    add(turns, 'no apps', 250, 160, deals(turnsOf([]), 250, 160));
    add(states, 'one app', 320, 164, main(left(APPS.slice(0, 1)), 320, 164));
    add(states, 'one app, Samsung', 333, 179, main(left(APPS.slice(0, 1)), 333, 179));
    add(states, 'one app used up', 250, 160, main(left(APPS.slice(1, 2)), 250, 160, running(24)));
    add(states, 'morning', 320, 164, main(left(APPS, { kept: 88, fresh: true }), 320, 164));
    add(states, 'morning, narrow', 250, 160, main(left(APPS, { kept: 28, fresh: true }), 250, 160));
    add(states, 'one limit for all', 300, 164, main(left(APPS, { total: 120 }), 300, 164));
    add(states, 'no limits', 300, 164, main(null, 300, 164));
    add(states, 'no usage access', 250, 160, main(null, 250, 160, null, false));
  }
}
globalThis.RESULT = { timeleft, states, turns, screentime };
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
    const page = await browser.newPage({ viewport: { width: 2000, height: 900 } });
    const rows = [...new Set(widgets.map((w) => w.row))].map((r) => `<div style="display:flex;gap:10px;margin:8px;align-items:flex-start">${widgets.filter((w) => w.row === r).map((w) => `<div class="widget" title="${esc(w.name)}" style="width:${w.width}px;height:${w.height}px;flex-shrink:0">${html(w.tree, w.row.endsWith('1.3') ? 1.3 : 1)}</div>`).join('')}</div>`);
    await page.setContent(`<style>${face}body{margin:0;background:#5b6472}</style>${rows.join('')}`);
    await page.evaluate(() => document.fonts.ready);
    const found = await page.evaluate(() => [...document.querySelectorAll('.widget')].flatMap((w) => {
      const box = w.getBoundingClientRect();
      return [...w.querySelectorAll('.text')].filter((t) => {
        const r = t.getBoundingClientRect();
        return t.scrollHeight > t.clientHeight + 3 || t.scrollWidth > t.clientWidth + 1 || r.right > box.right - 13 || r.bottom > box.bottom - 10;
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
