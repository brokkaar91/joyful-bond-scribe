// The made-up phone as an iPhone: what modules/screentime-native answers there. Same apps and days as phone.js.
// data=0: allowed, but without minutes and names (outside the EU, or said no). asked=pause|limit|scroll|block|strict:
// the button on a shield just opened ScreenLimit. lost=2: iOS no longer knows two of the chosen apps, until they are chosen again.
import React from 'react';
import { Text, View } from 'react-native';
import { APPS, cfg, minutesOf } from './phone';

const BUNDLES = ['com.burbn.instagram', 'com.zhiliaoapp.musically', 'com.google.ios.youtube', 'com.toyopagroup.picaboo', 'net.whatsapp.WhatsApp', 'com.reddit.Reddit', 'com.facebook.Facebook', 'com.midasplayer.apps.candycrushsaga', 'com.google.chrome.ios', 'com.spotify.client', 'nl.nos.app', 'com.netflix.Netflix'];
const q = new URLSearchParams(window.location.search);
const get = (k, d) => q.get(k) ?? window.sessionStorage.getItem('p_' + k) ?? d;
const hidden = (i) => 'ios.' + String(i + 1).padStart(12, '0');
let data = cfg.usage && get('data', '1') === '1';
let status = cfg.detect ? (data ? 'data' : 'approved') : get('denied', '0') === '1' ? 'denied' : 'notDetermined';
let listeners = [];

/** The chosen apps as they are in the database (seed.js). */
export const APP_IDS = APPS.map((a, i) => (data || status !== 'approved' ? a[0] : hidden(i)));
/** Whether the days before today are known: always on Android, on an iPhone only when it shares them. */
export const sharesMinutes = !window.__iphone || status !== 'approved';
const lines = (list) => list.map((_, i) => (data ? { id: BUNDLES[i], name: APPS[i][1] } : { id: hidden(i) }));

let asked = get('asked', '');
let lost = Number(get('lost', '0'));
export const phone = {
  getPermission: () => status,
  async askPermission() {
    if (get('grant', '0') === '1') { data = get('data', '1') === '1'; status = data ? 'data' : 'approved'; listeners.forEach((l) => l({ status })); } else status = 'denied';
    return { status };
  },
  async setPlan(json) { window.__plan = JSON.parse(json); },
  async openApp() {}, async moreTime() {}, async stopScrolling() {}, async refreshApps() {},
  async takeAsked() {
    const cover = asked; asked = '';
    return cover ? { id: data ? BUNDLES[Number(get('app', '0'))] : hidden(Number(get('app', '0'))), cover, at: Date.now(), ...(cover === 'scroll' ? { minutes: 10 } : {}) } : null;
  },
  async takeLog() { return []; },
  async getState() { return '{}'; },
  async getApps() { return status === 'data' || status === 'approved' ? lines(data ? APPS : APPS.slice(0, cfg.apps)).map((a, i) => (i < lost ? { ...a, lost: 'yes' } : a)) : []; },
  async getInstalledApps() { return lines(APPS); },
  async pickApps() { lost = 0; return lines(APPS.slice(0, 3)).map((a) => a.id); },
  async getUsage(from, to) {
    const out = [];
    for (let h = new Date(from).setMinutes(0, 0, 0); h < to; h += 3600000) {
      for (const [i, ms] of minutesOf(h, h + 3600000).entries()) if (ms > 0) out.push({ id: BUNDLES[i], start: h, end: h + 3600000, ms, pickups: 1 });
    }
    return out;
  },
  addListener(_, l) { listeners.push(l); return { remove() { listeners = listeners.filter((x) => x !== l); } }; },
};

/** What iOS draws for an app it does not name to us. */
export function Drawn({ appId, part, size, color, style }) {
  const i = Math.max(0, Math.max(BUNDLES.indexOf(appId), Number(appId.replace('ios.', '')) - 1 || 0));
  const name = APPS[i]?.[1] ?? '?';
  if (part === 'name') return React.createElement(View, { style }, React.createElement(Text, { numberOfLines: 1, style: { fontSize: size, color } }, name));
  return React.createElement(View, { style: [style, { borderRadius: size * 0.22, backgroundColor: ['#C13584', '#111', '#F00', '#FFFC00', '#25D366', '#FF4500'][i % 6], alignItems: 'center', justifyContent: 'center' }] }, React.createElement(Text, { style: { color: '#fff', fontSize: size * 0.4 } }, name[0]));
}
