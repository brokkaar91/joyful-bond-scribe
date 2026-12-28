// Helpers for scenes: every value comes from t, so a frame is always the same.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, from, d) => clamp((t - from) / d);
const out = x => 1 - Math.pow(1 - x, 3);
const back = x => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
const show = (el, o) => { el.style.opacity = o; el.style.visibility = o <= 0 ? 'hidden' : 'visible'; };
// The end card, with the fixed lines from docs/brand/BRAND.md.
const LOGO = `<svg viewBox="0 0 272 326"><defs><linearGradient id="lg" x1="20" y1="20" x2="252" y2="306" gradientUnits="userSpaceOnUse"><stop stop-color="#6F6BFF"/><stop offset=".5" stop-color="#9A5CF6"/><stop offset="1" stop-color="#C77DFF"/></linearGradient></defs><path d="M136 20 C172 42 210 54 246 56 C250 56 252 58 252 62 L252 160 C252 226 208 274 136 306 C64 274 20 226 20 160 L20 62 C20 58 22 56 26 56 C62 54 100 42 136 20 Z" fill="#7C6CFF" fill-opacity=".12" stroke="url(#lg)" stroke-width="30" stroke-linejoin="round"/><rect x="95" y="116" width="32" height="98" rx="16" fill="#F1EDFF"/><rect x="145" y="116" width="32" height="98" rx="16" fill="#F1EDFF"/></svg>`;
function endCard() {
  const d = document.createElement('div');
  d.className = 'full glow end';
  d.id = 'end';
  d.innerHTML = LOGO + `<h2><span class="em">ScreenLimit:</span><br>Screen Time Guard</h2><p>Block apps, Scroll limit &amp; Focus</p><p class="s">Take back your life.</p>`;
  document.body.append(d);
  show(d, 0);
}

// A made-up video feed: no real app, account or brand.
const POSTS = [
  ['#FF7A59,#FFD166', '🐕', 'he waits for the bus every day'], ['#3A86FF,#8338EC', '🧀', 'ranking cheese by sound'],
  ['#06D6A0,#118AB2', '🚜', 'restoring a rusty tractor, part 1'], ['#EF476F,#FF9F1C', '🍝', 'my grandma reacts to pasta hacks'],
  ['#7209B7,#F72585', '🪩', 'the dance, but in slow motion'], ['#FFBE0B,#FB5607', '🐸', 'frog update: he is thriving'],
  ['#4CC9F0,#4361EE', '🧊', 'cleaning a pool for 3 hours'], ['#80ED99,#38A3A5', '🥑', 'things you cut wrong'],
];
function feed(el) {
  el.innerHTML = POSTS.concat(POSTS.slice(0, 2)).map(([g, e, c]) => `<div style="height:960px;position:relative;background:linear-gradient(150deg,${g})">
    <div class="abs" style="left:0;right:0;top:300px;text-align:center;font-size:230px;line-height:1">${e}</div>
    <div class="abs" style="left:26px;bottom:200px;font:700 23px DM;text-shadow:0 1px 8px #0007;width:380px">${c}</div>
    <div class="abs" style="right:20px;bottom:230px;font-size:38px;line-height:1.9;text-align:center">❤️<br>💬<br>↗️</div></div>`).join('');
}
// Position in the feed after k swipes (k may be fractional: rests, then snaps, like a real one).
const swipeY = k => { const n = Math.floor(k), f = k - n; return ((n % POSTS.length) + out(clamp((f - 0.55) / 0.45))) * 960; };
