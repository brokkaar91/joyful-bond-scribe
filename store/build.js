/**
 * The pictures of the Google Play page: eight screenshots that are one long picture from morning to night, the banner and the icon.
 *   NODE_PATH=$(npm root -g) node store/build.js <folder of marketing/screens.js> [nl,en]
 * Words: store/LISTING.md has the same ones. Nothing here is shared with ScreenLimit (CLAUDE.md, "Never like ScreenLimit").
 */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const { pose, thing, fonts, phone, slab, cloud, COLORS: C, INK } = require('../marketing/kit.js');
const [, , SHOTS, langs = 'nl,en'] = process.argv, W = 1080, H = 1920, N = 8;

const WORDS = {
  nl: [
    ['Traag wint.', 'Een schildpad bewaakt je apps. Jij wint door je telefoon weg te leggen.'],
    ['Jij wilt scrollen. Nitro staat er al.', 'Eerst samen ademen. Dan kies jij.'],
    ['Eén afspraak voor al je apps', 'Tik op een woord en hij verandert.'],
    ['Loop weg, win schelpen', 'Het enige spel dat je wint zonder telefoon.'],
    ['Elke week een race tegen een haas', 'Hij is sneller. Maar hij doet een dutje.'],
    ['Toetsweek?<br>Ga in turtle mode.', 'Alles dicht, zo lang jij wilt.'],
    ['02:14. Nee.', '’s Nachts slapen je apps ook.'],
    ['Niemand kijkt mee', 'Geen account. Geen reclame. Alles blijft op je telefoon.'],
  ],
  en: [
    ['Slow wins.', 'A turtle guards your apps. You win by putting your phone down.'],
    ['You want to scroll. Nitro is already there.', 'Breathe together first. Then you choose.'],
    ['One deal for all your apps', 'Tap a word to change it.'],
    ['Walk away, win shells', 'The only game you win without your phone.'],
    ['A race every week, against a hare', 'He’s faster. But he naps.'],
    ['Finals week?<br>Go turtle mode.', 'Everything closed, for as long as you want.'],
    ['2:14 AM. No.', 'At night, your apps sleep too.'],
    ['Nobody is watching', 'No account. No ads. Everything stays on your phone.'],
  ],
};
const at = (x, y, what, style = '') => `<div style="position:absolute;left:${x}px;top:${y}px;${style}">${what}</div>`;
const mid = (x, y, w, what, style = '') => at(x - w / 2, y, what, `width:${w}px;display:flex;justify-content:center;${style}`);

/** The whole beach, eight pictures wide. */
function beach() {
  const L = W * N;
  const stops = (list) => list.map(([p, c]) => `<stop offset="${p}" stop-color="${c}"/>`).join('');
  const wave = (y, a, len, from = 0) => { let d = `M0 ${y}`; for (let x = 0; x < L; x += len) d += `q${len / 4} ${-a} ${len / 2} 0t${len / 2} 0`; return `${d}V${H}H0Z${from ? '' : ''}`; };
  const stars = Array.from({ length: 90 }, (_, i) => { const x = 5700 + ((i * 7919) % 2940), y = 40 + ((i * 4793) % 1050), r = 2 + (i % 3); return `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${Math.min(0.75, (x - 5500) / 2600 + 0.12).toFixed(2)}"/>`; }).join('');
  const dunes = `M0 1500C500 1430 900 1460 1400 1520S2500 1560 3100 1480S4300 1430 4900 1500S6200 1560 6900 1480S8100 1440 ${L} 1500V${H}H0Z`;
  const front = `M0 1730C700 1660 1300 1740 2000 1770S3400 1690 4200 1740S5700 1780 6500 1720S8000 1690 ${L} 1750V${H}H0Z`;
  return `<svg width="${L}" height="${H}" viewBox="0 0 ${L} ${H}" style="position:absolute;left:0;top:0">
    <defs>
      <linearGradient id="sky">${stops([[0, '#BFF3E6'], [0.24, '#D6F6EC'], [0.42, '#FFEDC2'], [0.53, '#FFD193'], [0.6, '#F3A57E'], [0.67, '#7C7DB5'], [0.75, '#23476F'], [0.87, '#0C2138'], [1, '#061425']])}</linearGradient>
      <linearGradient id="sea">${stops([[0, '#7FDCEB'], [0.4, '#7ED2E0'], [0.54, '#F0B98C'], [0.62, '#8F86B4'], [0.72, '#2C5B86'], [0.86, '#103552'], [1, '#0B2842']])}</linearGradient>
      <linearGradient id="sea2">${stops([[0, '#A9EBF2'], [0.4, '#A5E3EA'], [0.54, '#F8CFA2'], [0.62, '#A79CC4'], [0.72, '#3A6E9B'], [0.86, '#17456A'], [1, '#103552']])}</linearGradient>
      <linearGradient id="sand">${stops([[0, '#FCE9BE'], [0.42, '#FADFA6'], [0.56, '#EDB982'], [0.65, '#8A7A97'], [0.74, '#2F4F72'], [0.87, '#16324E'], [1, '#0F2740']])}</linearGradient>
      <linearGradient id="sand2">${stops([[0, '#F5D79A'], [0.42, '#F1C987'], [0.56, '#D79A66'], [0.65, '#6E6385'], [0.74, '#24405F'], [0.87, '#102840'], [1, '#0A1E33']])}</linearGradient>
      <radialGradient id="glow"><stop offset="0" stop-color="#FFF4C9" stop-opacity=".95"/><stop offset="1" stop-color="#FFE3A0" stop-opacity="0"/></radialGradient>
      <radialGradient id="moon"><stop offset="0" stop-color="#CFE6FF" stop-opacity=".5"/><stop offset="1" stop-color="#CFE6FF" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="${L}" height="${H}" fill="url(#sky)"/>${stars}
    <circle cx="4860" cy="1190" r="640" fill="url(#glow)"/><circle cx="4860" cy="1190" r="230" fill="#FFE07A"/>
    <circle cx="7470" cy="640" r="330" fill="url(#moon)"/><circle cx="7470" cy="640" r="120" fill="#FFE9A6"/><circle cx="7430" cy="610" r="22" fill="#F3D27C"/><circle cx="7510" cy="670" r="30" fill="#F3D27C"/><circle cx="7480" cy="580" r="14" fill="#F3D27C"/>
    <path d="${wave(1210, 26, 360)}" fill="url(#sea2)"/><path d="${wave(1270, 30, 480)}" fill="url(#sea)"/>
    <path d="${dunes}" fill="url(#sand)"/><path d="${front}" fill="url(#sand2)"/>
    <path d="M-40 1650C600 1590 1300 1660 2000 1690S3400 1610 4200 1650S5700 1690 6500 1640S7900 1610 8330 1640" fill="none" stroke="#FFFFFF" stroke-opacity=".55" stroke-width="12" stroke-linecap="round" stroke-dasharray="46 40"/>
  </svg>`;
}

function strip(lang) {
  const shot = (n) => path.join(SHOTS, lang, `${n}.png`), F = (n) => n * W, T = WORDS[lang];
  const title = T.map(([a, b], i) => {
    const night = i >= 5, hero = i === 0, big = hero ? 186 : i === 6 ? 156 : 104;
    return at(F(i) + 60, hero ? 150 : i === 6 ? 118 : 96, `<div style="font:800 ${big}px/${hero || i === 6 ? 1 : 1.03} 'Baloo 2';letter-spacing:-.015em;color:${night ? '#fff' : INK};text-wrap:balance">${a}</div><div style="font:700 ${hero ? 52 : 45}px/1.28 Nunito;color:${night ? '#C5DBEF' : '#3A5068'};margin:${hero ? 18 : 14}px auto 0;max-width:${hero ? 860 : 900}px;text-wrap:balance">${b}</div>`, `width:${W - 120}px;text-align:center`);
  }).join('');
  const ph = (i, name, y, tilt, dark, w = 640) => mid(F(i) + W / 2, y, w + 40, phone(shot(name), w, { dark, style: `transform:rotate(${tilt}deg)` }));
  const ping = (x, y, s, rot, text) => at(x, y, `<div style="font:800 ${s}px/1 'Baloo 2';color:#fff;background:${C.coral};border:${s * 0.13}px solid ${INK};border-radius:${s}px;padding:${s * 0.18}px ${s * 0.5}px ${s * 0.08}px;transform:rotate(${rot}deg)">${text}</div>`);
  const bubble = (x, y, s, rot, name) => at(x, y, `<div style="background:#fff;border:9px solid ${INK};border-radius:${s * 0.36}px;padding:${s * 0.16}px;transform:rotate(${rot}deg)">${thing(name, s)}</div>`);
  const shells = [[4180, 1590, 92, -18], [4275, 1690, 120, 14], [4110, 1745, 70, 30], [4420, 1770, 84, -8], [4350, 1560, 60, 22], [3330, 1010, 74, -20], [4205, 900, 84, 24], [4240, 1130, 58, -12], [3395, 800, 52, 16]].map(([x, y, s, r]) => at(x, y, thing('shell', s, { style: `transform:rotate(${r}deg)` }))).join('');
  return `<!doctype html><meta charset="utf8"><style>${fonts()}*{box-sizing:border-box}body{margin:0;width:${W * N}px;height:${H}px;position:relative;overflow:hidden}</style>${beach()}
    ${at(820, 640, cloud(520, '#fff', 'opacity:.75'))}${at(-160, 560, cloud(420, '#fff', 'opacity:.7'))}${at(1930, 700, cloud(460, '#fff', 'opacity:.7'))}${at(3060, 610, cloud(420, '#fff', 'opacity:.6'))}${at(4040, 760, cloud(380, '#fff', 'opacity:.45'))}
    ${title}
    ${at(930, 1190, pose('hareRun', 470))}
    ${mid(F(0) + 480, 1470, 800, slab(800))}${mid(F(0) + 480, 845, 800, pose('meh', 740))}
    ${bubble(58, 1330, 78, -12, 'heart')}${bubble(806, 1010, 70, 11, 'bell')}${ping(66, 1180, 58, -9, '99+')}
    ${ph(1, 'ask', 512, -2.5)}${ph(2, 'deal', 470, 2.5)}${ph(3, 'walked', 470, -2.5)}
    ${at(3130, 1480, pose('joy', 400, { style: 'transform:rotate(-4deg)' }))}
    ${shells}
    ${ph(4, 'race', 512, 2.5)}${at(5170, 1560, pose('hareSleep', 300))}
    ${ph(5, 'turtle', 512, -2.5, true)}
    ${ph(6, 'night', 512, 2.5, true)}${at(6476, 1262, pose('mehNight', 610))}
    ${mid(F(7) + W / 2, 660, 900, pose('hidden', 900))}
    ${at(8290, 1290, thing('flag', 380))}${at(7470, 1420, pose('hareOops', 430))}
  `;
}

function banner(lang) {
  const line = lang === 'nl' ? 'Traag wint.' : 'Slow wins.';
  const sub = lang === 'nl' ? 'Een schildpad bewaakt je apps.' : 'A turtle guards your apps.';
  return `<!doctype html><meta charset="utf8"><style>${fonts()}body{margin:0;width:1024px;height:500px;position:relative;overflow:hidden;background:linear-gradient(90deg,#BFF3E6,#D6F6EC 45%,#FFEDC2)}</style>
    ${at(-40, 40, cloud(230, '#fff', 'opacity:.8'))}${at(430, 24, cloud(200, '#fff', 'opacity:.7'))}
    <svg width="1024" height="500" style="position:absolute;left:0;top:0"><path d="M0 330q60-14 120 0t120 0t120 0t120 0t120 0t120 0t120 0t120 0t120 0V500H0Z" fill="#8FE3EF"/><path d="M0 392C200 366 420 404 640 390S900 372 1024 392V500H0Z" fill="#FBE4B2"/><path d="M0 446C240 424 520 462 760 446S960 436 1024 444V500H0Z" fill="#F3D08E"/></svg>
    ${at(60, 92, `<div style="font:800 112px/.95 'Baloo 2';letter-spacing:-.02em;color:${INK}">${line}</div><div style="font:700 34px/1.25 Nunito;color:#2F4660;margin-top:10px">${sub}</div>`)}
    ${at(62, 338, `<div style="display:flex;align-items:center;gap:14px;font:800 38px/1 'Baloo 2';color:${INK}">${pose('peek', 76)}<span style="padding-top:8px">Turtle <span style="color:${C.teal}">Mode</span></span></div>`)}
    ${at(610, 372, slab(380))}${at(612, 62, pose('meh', 345))}
  `;
}

(async () => {
  const b = await chromium.launch();
  for (const lang of langs.split(',')) {
    const out = path.join(__dirname, 'pictures', lang); fs.mkdirSync(out, { recursive: true });
    const p = await b.newPage({ viewport: { width: W * N, height: H } });
    await p.setContent(strip(lang)); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    for (let i = 0; i < N; i++) await p.screenshot({ path: path.join(out, `${i + 1}.jpg`), type: 'jpeg', quality: 92, clip: { x: i * W, y: 0, width: W, height: H } });
    await p.setViewportSize({ width: 1024, height: 500 }); await p.setContent(banner(lang)); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(out, 'banner.png') }); await p.close();
  }
  await b.close(); console.log('klaar');
})().catch((e) => { console.error(e); process.exit(1); });
