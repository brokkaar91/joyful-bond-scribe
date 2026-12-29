/**
 * The drawings, letters, colors and phone of Turtle Mode for everything that is made in a browser: the store page, the website and
 * the clips. The drawings are the app's own (src/turtle), plus a few only for marketing (poses.json here, made by tools/turtle).
 */
const fs = require('fs'), path = require('path');
const ts = require('typescript');
const ROOT = path.resolve(__dirname, '..');

/** Reads a small TypeScript file of the app, so a color or a drawing is never copied. */
const seen = {};
function load(file) {
  if (seen[file]) return seen[file].exports;
  if (file.endsWith('.json')) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const module = (seen[file] = { exports: {} });
  new Function('module', 'exports', 'require', js)(module, module.exports, (id) => {
    const at = path.resolve(path.dirname(file), id);
    return load(fs.existsSync(at) ? at : `${at}.ts`);
  });
  return module.exports;
}
const art = load(path.join(ROOT, 'src/turtle/art.ts'));
const { SKINS, PAINT } = load(path.join(ROOT, 'src/turtle/skins.ts'));
const MORE = JSON.parse(fs.readFileSync(path.join(__dirname, 'poses.json'), 'utf8'));
const NAMES = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/turtle/poses.json'), 'utf8'));

let n = 0;
/** One drawing as an <svg>, `h` pixels high. */
function pose(name, h, { skin = 'classic', drain, flip = false, style = '', cls = '' } = {}) {
  const d = MORE[name] ?? NAMES[name];
  if (!d) throw new Error(`no pose ${name}`);
  const id = `k${n++}_`;
  const svg = art.svgOf(d, { skin, ...(drain === undefined ? {} : { drain }), pad: 24 }).replace(/id="c(\d+)"/g, `id="${id}$1"`).replace(/url\(#c(\d+)\)/g, `url(#${id}$1)`);
  const k = h / d.h;
  return svg.replace('<svg ', `<svg class="${cls}" width="${((d.w + 48) * k).toFixed(1)}" height="${((d.h + 48) * k).toFixed(1)}" style="display:block;overflow:visible;${flip ? 'transform:scaleX(-1);' : ''}${style}" `);
}
/** A thing of the game: shell, flag, moon, trophy … */
const thing = (name, size, { skin = 'classic', style = '' } = {}) => art.svgOf(art.thingOf(name), { skin }).replace('<svg ', `<svg width="${size}" height="${size}" style="display:block;${style}" `);

const font = (family, weight, file) => `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/ttf;base64,${fs.readFileSync(path.join(ROOT, 'node_modules/@expo-google-fonts', file)).toString('base64')})}`;
const fontFile = (pkg, weight) => { const dir = path.join(ROOT, 'node_modules/@expo-google-fonts', pkg, weight); return path.join(pkg, weight, fs.readdirSync(dir).find((f) => f.endsWith('.ttf'))); };
/** Baloo 2 for headings and numbers, Nunito for the rest: the letters of the app. */
const fonts = () => [font('Baloo 2', 800, fontFile('baloo-2', '800ExtraBold')), font('Baloo 2', 700, fontFile('baloo-2', '700Bold')), font('Nunito', 700, fontFile('nunito', '700Bold')), font('Nunito', 800, fontFile('nunito', '800ExtraBold'))].join('');

const INK = PAINT.ink;
const COLORS = { ink: INK, cream: '#FFF9EF', mint: '#CFF6EC', mintDeep: '#9FE9D6', lime: '#B2F21E', gold: '#F8CB3A', coral: '#F2736A', teal: '#107E77', sky: '#7FD6FF', deep: '#061425', sea: '#0A1C30', seaLight: '#16395C', sand: '#FBE7B8', sandDeep: '#EFCB82' };

/** A phone around a real screen of the app. `src` is a picture file. */
function phone(src, w, { style = '', dark = false } = {}) {
  const data = `data:image/${src.endsWith('.png') ? 'png' : 'jpeg'};base64,${fs.readFileSync(src).toString('base64')}`;
  const r = w * 0.115, edge = w * 0.022;
  return `<div style="width:${w}px;border-radius:${r + edge}px;padding:${edge}px;background:${dark ? '#2F5C7C' : INK};box-shadow:0 ${w * 0.035}px 0 ${dark ? '#04101E' : '#0B1A2E'}, 0 ${w * 0.09}px ${w * 0.12}px rgba(6,20,37,.35);${style}"><img src="${data}" style="display:block;width:100%;border-radius:${r}px"></div>`;
}

/** A phone lying flat, for Nitro to sit on. The light of its screen still comes out from under him. */
function slab(w, { glow = '#7FD6FF', style = '' } = {}) {
  const id = `s${n++}`;
  return `<svg width="${w}" height="${w * 0.27}" viewBox="0 0 1000 270" style="display:block;overflow:visible;${style}">
    <defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#A47BEF"/><stop offset=".5" stop-color="${glow}"/><stop offset="1" stop-color="#F2736A"/></linearGradient></defs>
    <path d="M118 30Q134 8 164 8L836 8Q866 8 882 30L982 190Q996 214 980 236Q966 256 936 256L64 256Q34 256 20 236Q4 214 18 190Z" fill="#0B1A2E" stroke="${INK}" stroke-width="16" stroke-linejoin="round"/>
    <path d="M134 34Q146 20 170 20L830 20Q854 20 866 34L954 172Q966 194 936 196L64 196Q34 194 46 172Z" fill="url(#${id})" stroke="${INK}" stroke-width="10"/>
  </svg>`;
}
const CLOUD = 'M14 44C4 44 0 38 0 32C0 24 7 19 15 20C17 9 27 2 38 4C44 5 49 8 52 13C57 8 66 7 73 11C78 14 81 18 82 23C92 20 104 24 108 32C116 33 120 37 120 40C120 43 117 44 113 44Z';
const cloud = (w, color, style = '') => `<svg width="${w}" height="${(w * 46) / 120}" viewBox="0 0 120 46" style="display:block;${style}"><path d="${CLOUD}" fill="${color}"/></svg>`;

module.exports = { ROOT, SKINS, PAINT, COLORS, INK, pose, thing, fonts, phone, slab, cloud, data: (d) => MORE[d] ?? NAMES[d] };
