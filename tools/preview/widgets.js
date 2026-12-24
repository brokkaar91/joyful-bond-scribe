// Draws both home-screen widgets from their real code, in four languages, several widths, and with
// normal and large system text, and lists every text that gets cut off. No phone needed.
//
//   NODE_PATH=$(npm root -g) node tools/preview/widgets.js <outdir>     → <outdir>/screentime.png, focus.png
//
// Uses esbuild from website/node_modules and Android's own font (Roboto, downloaded once to <outdir>).
// It follows Android's layout rules closely, but a real phone has the last word.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { chromium } = require('playwright');

const REPO = path.resolve(__dirname, '../..');
const esbuild = require(path.join(REPO, 'website/node_modules/esbuild'));
const OUT = path.resolve(process.argv[2] || 'widget-pictures');
const ROBOTO = 'https://github.com/googlefonts/roboto-3-classic/releases/download/v3.011/Roboto_v3.011.zip';

const STUBS = {
  'react-native': 'export const Platform = { OS: "android" }; export const PixelRatio = { getFontScale: () => globalThis.SCALE };',
  'react-native-android-widget': "export const FlexWidget = 'FlexWidget', TextWidget = 'TextWidget', SvgWidget = 'SvgWidget', requestWidgetUpdate = () => {};",
  '@react-native-async-storage/async-storage': 'export default {};',
};

const ENTRY = `
import { setLanguage } from '@/i18n';
import { screenTimeView } from '@/lib/screenTimeWidget';
import { ScreenTimeWidget } from '@/widgets/ScreenTimeWidget';
import { FocusWidget } from '@/widgets/FocusWidget';
import { focusWidgetText } from '@/widgets/focusWidgetState';
const tree = (e) => {
  if (e === null || e === undefined || e === false) return null;
  if (Array.isArray(e)) return e.map(tree);
  if (typeof e.type === 'function') return tree(e.type(e.props));
  const { children, ...props } = e.props;
  return { type: e.type, props, children: tree(children) };
};
const day = (key, total) => ({ key, perPackage: {}, total });
const WEEK = [171, 155, 118, 131, 96, 102, 108].map((m, i) => day('2026-12-' + (18 + i), m));
const LONG = [...WEEK.slice(0, 6), day('2026-12-24', 643)];
const screentime = [], focus = [];
for (const scale of [1, 1.3]) {
  globalThis.SCALE = scale;
  for (const lang of ['en', 'nl', 'de', 'fr']) {
    setLanguage(lang);
    for (const [style, width, week] of [['number', 130, WEEK], ['number', 150, WEEK], ['number', 172, WEEK], ['number', 150, LONG], ['week', 300, WEEK], ['week', 338, WEEK]])
      screentime.push({ name: [lang, style, width, 'text x' + scale].join(' '), row: lang + scale, width, height: style === 'week' ? 164 : 192, tree: tree(ScreenTimeWidget({ view: screenTimeView(week, 142), style, widthDp: width })) });
    for (const width of [250, 300]) for (const running of [false, true])
      focus.push({ name: [lang, running ? 'running' : 'choose', width, 'text x' + scale].join(' '), row: lang + scale, width, height: 150, tree: tree(FocusWidget({ text: focusWidgetText(running ? new Date(2026, 11, 24, 17, 30).getTime() : null), running, widthDp: width })) });
  }
}
globalThis.RESULT = { screentime, focus };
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

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const size = (v) => (v === 'match_parent' ? '100%' : `${v}px`);
let shields = 0;

/** Android's rules in CSS: children take their own width unless told otherwise, and text has Android's font padding. */
function html(e, scale) {
  if (!e) return '';
  if (Array.isArray(e)) return e.map((x) => html(x, scale)).join('');
  const s = e.props.style || {};
  if (e.type === 'SvgWidget') {
    shields += 1;
    return e.props.svg.replace(/id="g"/, `id="g${shields}"`).replace(/url\(#g\)/g, `url(#g${shields})`).replace('<svg ', `<svg style="flex-shrink:0" width="${s.width}" height="${s.height}" `);
  }
  if (e.type === 'TextWidget') {
    const px = s.fontSize * (e.props.allowFontScaling === false ? 1 : scale);
    return `<div class="text" title="${esc(e.props.text)}" style="font:${s.fontWeight || 400} ${px}px/1.172 Roboto;color:${s.color};padding:.129em 0 .027em;max-width:100%;overflow-wrap:break-word;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${e.props.maxLines || 9};overflow:hidden">${esc(e.props.text)}</div>`;
  }
  const css = { display: 'flex', 'box-sizing': 'border-box', 'min-width': 0, 'flex-direction': s.flexDirection || 'column', 'align-items': s.alignItems || 'flex-start', 'justify-content': s.justifyContent || 'flex-start' };
  if (s.width !== undefined) css.width = size(s.width);
  if (typeof s.width === 'number') css['flex-shrink'] = 0;
  if (s.height !== undefined) css.height = size(s.height);
  if (s.flex !== undefined) css.flex = `${s.flex} 1 0`;
  if (s.flexGap) css.gap = `${s.flexGap}px`;
  if (s.padding) css.padding = `${s.padding}px`;
  if (s.marginTop) css['margin-top'] = `${s.marginTop}px`;
  if (s.borderRadius) css['border-radius'] = `${s.borderRadius}px`;
  if (s.backgroundColor) css.background = s.backgroundColor;
  if (s.borderWidth) css.border = `${s.borderWidth}px solid ${s.borderColor}`;
  return `<div style="${Object.entries(css).map(([k, v]) => `${k}:${v}`).join(';')}">${html(e.children, scale)}</div>`;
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
    const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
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
  await browser.close();
  process.exit(cut ? 1 : 0);
})();
