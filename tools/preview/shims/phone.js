// A made-up phone: apps, a usage log that goes back ten days (as Android's does), and permissions from the URL.
const q = new URLSearchParams(window.location.search);
const get = (k, d) => q.get(k) ?? window.sessionStorage.getItem('p_' + k) ?? d;
for (const [k, v] of q) window.sessionStorage.setItem('p_' + k, v);

export const cfg = {
  lang: get('lang', 'nl'),
  premium: get('premium', '1') === '1',
  // In the free month (with premium=1).
  trial: get('trial', '0') === '1',
  onboarded: get('onboarded', '1') === '1',
  // With onboarded=0: the apps are already chosen, for the steps after that one.
  chosen: get('chosen', '0') === '1',
  detect: get('detect', '1') === '1',
  usage: get('usage', '1') === '1',
  days: Number(get('days', '40')),
  apps: Number(get('apps', '4')),
  empty: get('empty', '0') === '1',
  done: get('done', '0') === '1',
  friend: get('friend', ''),
  // The test app as a free customer.
  free: get('free', '0') === '1',
  // used=0 for a fresh day. plans: 0 for none, now for one that runs (nowlocked: locked). quiet: minutes of "Quiet time" that runs.
  used: get('used', '1') !== '0',
  // used=all: every time of today is used up.
  allUsed: get('used', '1') === 'all',
  // instead=read,walk,own:gitaar spelen: what they do instead. weeks=1: weeks behind them that went as agreed, with a few hard days.
  instead: get('instead', ''),
  weeks: get('weeks', '0') === '1',
  // agree=90: minutes a day together. rules=1: every rule behind the +. left=3: so many minutes left today.
  agree: get('agree', '90') === 'none' ? null : Number(get('agree', '90')),
  rules: get('rules', '0') === '1',
  // own=20: only TikTok has a limit of its own, and used up is used up.
  own: Number(get('own', '0')),
  left: get('left', '') === '' ? null : Number(get('left', '')),
  plans: get('plans', '1'),
  quiet: Number(get('quiet', '0')),
  // old=1: someone who had separate limits and a Bedtime. old=2: an agreement for each app.
  old: get('old', '0') === '1',
  each: get('old', '0') === '2',
  // broken=1: a number is missing from every kept day (found on a real Android, 2026-12-29).
  broken: get('broken', '0') === '1',
  // game=0: it begins today. news=1: this morning's news is still to be seen. skin=coral, name=Flash.
  game: get('game', '1') === '1',
  news: get('news', '0') === '1',
  skin: get('skin', 'classic'),
  name: get('name', 'Turbo'),
  // seen=1: the card about what is new was read already.
  seen: get('seen', '0') === '1',
  // look=night or look=day; as the phone (and so by day here) by default.
  look: get('look', 'auto'),
};

export const APPS = [
  ['com.instagram.android', 'Instagram', 4],
  ['com.zhiliaoapp.musically', 'TikTok', 4],
  ['com.google.android.youtube', 'YouTube', 2],
  ['com.snapchat.android', 'Snapchat', 4],
  ['com.whatsapp', 'WhatsApp', 4],
  ['com.reddit.frontpage', 'Reddit', 4],
  ['com.facebook.katana', 'Facebook', 4],
  ['com.king.candycrushsaga', 'Candy Crush Saga', 0],
  ['com.android.chrome', 'Chrome', 7],
  ['com.spotify.music', 'Spotify', 1],
  ['nl.nos.app', 'NOS', 5],
  ['com.netflix.mediaclient', 'Netflix', 2],
];
const MIN = 60000;
const DAY = 24 * 60 * MIN;
const rnd = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
const names = [...APPS.map((a) => a[0]), 'com.google.android.apps.nexuslauncher'];

function events(from, to) {
  const out = { p: [], c: [], k: [], t: [] };
  const push = (p, k, t) => { if (t >= from && t <= to) { out.p.push(p); out.c.push(1); out.k.push(k); out.t.push(t); } };
  if (!cfg.usage || cfg.empty) return out;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  // Android keeps about ten days.
  for (let ago = 10; ago >= 0; ago--) {
    const d0 = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ago).getTime();
    const before = ago > cfg.days;
    const list = [];
    for (let i = 0; i < APPS.length; i++) {
      const base = [62, 48, 40, 14, 38, 16, 9, 12, 22, 6, 5, 20][i] * (before ? 1.35 : 0.8);
      const sessions = [9, 7, 4, 6, 12, 3, 2, 2, 6, 2, 2, 1][i];
      for (let s = 0; s < sessions; s++) {
        const h = 7.2 + rnd(ago * 31 + i, s) * 16;
        const len = (base / sessions) * (0.5 + rnd(ago + s, i * 7) * 1.1);
        list.push([d0 + h * 60 * MIN, len * MIN, i]);
      }
    }
    list.sort((a, b) => a[0] - b[0]);
    let free = 0;
    for (const [s0, len, i] of list) {
      const s = Math.max(s0, free + 20000);
      const e = Math.min(s + len, d0 + DAY - 1);
      if (e <= s) continue;
      push(i, 1, s); push(i, 2, e);
      free = e;
    }
  }
  return out;
}

const given = {};
// With grant=1 every switch goes on when the app sends you to it; without it you come back empty-handed.
const came = (key) => { if (get('grant', '0') === '1') { given[key] = true; if (key === 'accessibility') given.serviceHealthy = true; if (key === 'usageStats') cfg.usage = true; } setTimeout(() => { document.dispatchEvent(new Event('visibilitychange')); }, 50); };
export const notify = { on: () => given.notifications ?? (cfg.detect && get('notif', '1') === '1'), answer: get('asked', 'yes'), allow() { given.notifications = true; } };
const perms = () => ({ accessibility: cfg.detect, usageStats: cfg.usage, overlay: get('overlay', cfg.detect ? '1' : '0') === '1', notifications: notify.on(), serviceHealthy: cfg.detect, ...given });
// The phone in someone's hand: phone.open('com.instagram.android') opens an app as far as Turtle Mode can tell, so its
// watcher, its rules and its screens run together (tools/preview/walk.js). Time is the page's own clock.
const listeners = {};
const tell = (event, payload) => { for (const f of [...(listeners[event] ?? [])]) f(payload); };
let watched = [], front = null, check;
const report = (packageName, source) => tell('onForeground', { packageName, source, timestamp: Date.now(), watched: watched.includes(packageName) });
window.phone = {
  /** What stands in the notification shade, by id. */
  messages: {},
  open(pkg) { front = pkg; report(pkg, 'accessibility'); },
  home() { front = null; report('home.screen', 'home'); },
  off() { front = null; report('screen.off', 'screen'); },
  browse(host) { tell('onBrowserUrl', { packageName: 'com.android.chrome', host, timestamp: Date.now() }); },
};
export const phone = {
  async start() {}, async stop() {},
  async getPermissionStatus() { return perms(); },
  async openAccessibilitySettings() { came('accessibility'); }, async openUsageAccessSettings() { came('usageStats'); }, async openOverlaySettings() { came('overlay'); }, async openNotificationSettings() {},
  async openAppInfo() { return true; },
  async openOemAutostartSettings() { return true; },
  async getInstalledApps() { return APPS.map(([packageName, label, category]) => ({ packageName, label, category, iconBase64: null })); },
  async getUsageEvents(a, b) { return { names, ...events(a, b), ignored: ['com.google.android.apps.nexuslauncher'] }; },
  async showPause() { return true; }, async goHome() { setTimeout(() => window.phone.home(), 50); },
  // The app was still open behind the shield, and says so.
  async closePause() { const pkg = front; setTimeout(() => { if (pkg && front === pkg) report(pkg, 'accessibility'); }, 50); },
  async consumePendingPause() { return null; },
  async setWatchedPackages(packages) { watched = packages; }, async setWakeRules() {}, async setQuietUntil() {}, async setGuardRules() {}, async setContentReadingPackages() {},
  async scheduleDeepPause() {}, async cancelDeepPause() {}, 
  async scheduleCheck(pkg, at) { clearTimeout(check); check = setTimeout(() => { if (front === pkg) report(pkg, 'timer'); }, Math.max(0, at - Date.now())); }, async cancelCheck() { clearTimeout(check); },
  async getOemName() { return get('maker', 'samsung'); },
  async isSystemDark() { return get('dark', '1') === '1'; },
  async getNextAlarm() { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(7, 0, 0, 0); return d.getTime(); },
  async requestPinWidget() { return true; },
  async setFocusTile() {}, async takeFocusTile() { return null; }, async requestFocusTile() { return get('tile', 'added'); }, onFocusTile() { return null; },
  addListener(event, f) { (listeners[event] ??= new Set()).add(f); return { remove() { listeners[event].delete(f); } }; },
};
