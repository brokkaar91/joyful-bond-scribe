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
  detect: get('detect', '1') === '1',
  usage: get('usage', '1') === '1',
  days: Number(get('days', '40')),
  apps: Number(get('apps', '4')),
  empty: get('empty', '0') === '1',
  done: get('done', '0') === '1',
  friend: get('friend', ''),
  // The trial app (docs/EENVOUDIG.md): version=simple|rules, or none for its first screen; free=1 as a free customer.
  version: get('version', ''),
  free: get('free', '0') === '1',
  // One agreement per app (docs/AFSPRAAK.md); deal=0 for the separate limits. used=0 for a fresh day.
  deal: get('deal', '1') === '1',
  used: get('used', '1') === '1',
  // old=1: someone who had the version before, with limits and a Bedtime but no agreements yet.
  old: get('old', '0') === '1',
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
const perms = () => ({ accessibility: cfg.detect, usageStats: cfg.usage, overlay: get('overlay', cfg.detect ? '1' : '0') === '1', notifications: cfg.detect && get('notif', '1') === '1', serviceHealthy: cfg.detect, ...given });
export const phone = {
  async start() {}, async stop() {},
  async getPermissionStatus() { return perms(); },
  async openAccessibilitySettings() { came('accessibility'); }, async openUsageAccessSettings() { came('usageStats'); }, async openOverlaySettings() { came('overlay'); }, async openNotificationSettings() {},
  async openAppInfo() { return true; },
  async openOemAutostartSettings() { return true; },
  async getInstalledApps() { return APPS.map(([packageName, label, category]) => ({ packageName, label, category, iconBase64: null })); },
  async getUsageEvents(a, b) { return { names, ...events(a, b), ignored: ['com.google.android.apps.nexuslauncher'] }; },
  async showPause() { return true; }, async goHome() {}, async closePause() {}, async consumePendingPause() { return null; },
  async setWatchedPackages() {}, async setWakeRules() {}, async setQuietUntil() {}, async setGuardRules() {}, async setContentReadingPackages() {},
  async scheduleDeepPause() {}, async cancelDeepPause() {}, async scheduleDoomscrollCheck() {}, async cancelDoomscrollCheck() {},
  async getScrolledMeters() { return cfg.empty ? {} : { 'com.instagram.android': 61, 'com.zhiliaoapp.musically': 34 }; },
  async startDim() { return true; }, async stopDim() {},
  async getOemName() { return get('maker', 'samsung'); },
  async isSystemDark() { return get('dark', '1') === '1'; },
  async getNextAlarm() { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(7, 0, 0, 0); return d.getTime(); },
  async requestPinWidget() { return true; },
  async setFocusTile() {}, async takeFocusTile() { return null; }, async requestFocusTile() { return get('tile', 'added'); }, onFocusTile() { return null; },
  addListener() { return { remove() {} }; },
};
