import { APPS, cfg } from './phone';

const { exampleGame } = require('../src/game/example');

const DAY = 86400000;
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const rnd = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

/** What the app would have in its database after `days` days of use. */
export async function seed(h) {
  const set = (k, v) => h.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [k, JSON.stringify(v)]);
  await set('language', cfg.lang);
  if (cfg.look !== 'auto') await set('look', cfg.look);
  if (cfg.seen) await set('trial.seenNew', 999);
  if (cfg.free) await set('trial.asFree', true);
  // Someone who had an earlier version still has to be moved in (src/services/settleIn.ts).
  if (!cfg.old && !cfg.each) await set('oneTotal', true);
  if (!cfg.onboarded) {
    for (const a of cfg.chosen ? APPS.slice(0, cfg.apps) : []) await h.runAsync('INSERT INTO apps (package, label, category, selected) VALUES (?, ?, ?, ?)', [a[0], a[1], 'scroll', 1]);
    return;
  }
  const now = Date.now();
  const started = now - cfg.days * DAY;
  const chosen = APPS.slice(0, cfg.apps);
  const usual = Object.fromEntries(APPS.map((a, i) => [a[0], Math.round([62, 48, 40, 14, 38, 16, 9, 12, 22, 6, 5, 20][i] * 1.35)]));
  await set('onboardingDone', true);
  // consent=1: they said yes to the explanation before the accessibility switch, long ago.
  if (new URLSearchParams(window.location.search).get('consent') === '1') await set('accessibilityConsentAt', 1);
  await set('startedAt', started);
  await set('age', 22);
  await set('baseline', { capturedAt: started, phoneDailyMinutes: 318, perAppDailyMinutes: usual, daysMeasured: 7 });
  for (const [i, a] of APPS.entries()) {
    if (i < 8) await h.runAsync('INSERT INTO apps (package, label, category, selected) VALUES (?, ?, ?, ?)', [a[0], a[1], 'scroll', i < cfg.apps ? 1 : 0]);
  }
  const instead = cfg.instead ? cfg.instead.split(',') : [];
  if (instead.length > 0) await set('instead', instead);
  const first = key(new Date(started));
  const deal = { day: cfg.agree, stretch: 10, from: 22.5, till: 7, times: cfg.rules ? 8 : null, lock: cfg.rules || cfg.own > 0, own: (cfg.rules || cfg.own > 0) && chosen[1] ? { [chosen[1][0]]: cfg.own || 20 } : {} };
  if (!cfg.old && !cfg.each) await set('agreement', { saved: { deal, started: first, changedAt: started }, apps: Object.fromEntries(chosen.map((a) => [a[0], first])) });
  // An agreement for each app, as it was before 2026-12-28.
  if (cfg.each) {
    const sentence = (more) => ({ day: 30, stretch: 10, from: 22.5, early: null, times: null, longer: false, lock: false, ...more });
    const words = [sentence({}), sentence({ day: 20, lock: true }), sentence({ day: 60, stretch: 15, from: null }), sentence({ day: null, stretch: 15, from: 22 })];
    await set('deals', { base: words[0], deals: Object.fromEntries(chosen.map((a, i) => [a[0], { deal: words[i % words.length], started: first, changedAt: started }])) });
  }
  /** Minutes in each app today, and how much of the day an app takes on other days. */
  const used = [28, 16, 9, 6, 0, 4];
  const share = [0.42, 0.3, 0.18, 0.1, 0, 0];
  const log = {};
  for (let ago = Math.min(40, cfg.days); ago >= (cfg.used ? 0 : 1); ago--) {
    const all = cfg.agree ?? 90;
    log[key(new Date(now - ago * DAY))] = Object.fromEntries(chosen.map((a, i) => {
      const min = (minutes, more = {}) => [a[0], { spent: Math.round(minutes) * 60000, run: 0, left: 0, opens: Math.ceil(minutes / 9), passed: Math.ceil(minutes / 7), extras: 0, ...(cfg.broken ? {} : { extra: 0 }), day: cfg.each ? [30, 20, 60, null][i % 4] : cfg.agree, ...more }];
      if (ago > 0) return min(all * share[i] * (0.6 + rnd(ago, i) * 0.35), { emergency: i === 0 && (ago === 12 || ago === 25), did: instead.length > 0 && ago % 2 === 0 ? { [instead[(ago / 2 + i) % instead.length]]: 1 } : {} });
      const together = chosen.reduce((sum, _, k) => sum + (used[k] ?? 0), 0);
      // `&left=3`: so many minutes left today; used=all: none.
      const more = cfg.allUsed ? all - together : cfg.left !== null ? all - cfg.left - together : 0;
      return min(Math.max(0, (used[i] ?? 0) + (i === 0 ? more : 0)));
    }));
  }
  if (!cfg.old) await set('dealLog', log);
  if (cfg.game && !cfg.old && !cfg.each) {
    const { game, news } = exampleGame(new Date(now));
    await set('game', { game: { ...game, quests: null }, news: cfg.news ? news : null });
  }
  await set('turtle', { skin: cfg.skin, name: cfg.name });
  if (cfg.old) {
    const timers = Object.fromEntries(chosen.map((a) => [a[0], Math.max(5, Math.round((usual[a[0]] * 0.7) / 5) * 5)]));
    await set('appTimers', timers);
    await set('budgetMin', Object.values(timers).reduce((x, y) => x + y, 0));
  }
  if (cfg.premium) {
    await set('entitlement', { active: true, kind: cfg.trial ? 'trial' : 'subscription', productId: 'screenlimit_premium:yearly', expiresAt: now + (cfg.trial ? 29 : 200) * DAY, willRenew: true, purchasedAt: started, managementUrl: null });
    await set('blockedSites', ['reddit.com', '9gag.com']);
  }
  // Gambling and adult sites locked, with the key at a friend's: `&friend=Sam`.
  if (cfg.friend) {
    await set('siteGuard', { gambling: true, adult: true, lock: { since: started, until: null }, offRequestedAt: null, key: { salt: 's', code: 'c', friend: cfg.friend, since: started }, pendingKey: null, misses: [] });
  }
  if (cfg.empty) return;
  // Days that are over, as the app keeps them itself.
  for (let ago = cfg.days; ago > (cfg.weeks ? 0 : 10); ago--) {
    const d = new Date(now - ago * DAY);
    const per = Object.fromEntries(APPS.map((a, i) => [a[0], Math.round([62, 48, 40, 14, 38, 16, 9, 12, 22, 6, 5, 20][i] * (0.75 + rnd(ago, i) * 0.5 + ago / 90))]));
    if (log[key(d)]) chosen.forEach((a) => { per[a[0]] = (log[key(d)][a[0]]?.spent ?? 0) / 60000; });
    await h.runAsync('INSERT INTO day_usage (day_key, total, per_package, opens) VALUES (?, ?, ?, ?)', [key(d), Object.values(per).reduce((x, y) => x + y, 0), JSON.stringify(per), JSON.stringify(Object.fromEntries(APPS.map((a, i) => [a[0], 6 + (i % 5)])))]);
  }
  for (let ago = Math.min(7, cfg.days); ago >= 0; ago--) {
    for (let i = 0; i < 9; i++) {
      const d = new Date(now - ago * DAY); d.setHours(7 + Math.floor(rnd(ago, i) * 16), Math.floor(rnd(i, ago) * 59));
      if (d.getTime() > now) continue;
      await h.runAsync('INSERT INTO pauses (package, ts, day_key, arm, firmness, loops, outcome) VALUES (?, ?, ?, NULL, ?, 1, ?)', [APPS[i % cfg.apps || 0][0], d.getTime(), key(d), 'balanced', rnd(ago * 3, i) > 0.42 ? 'let-go' : 'opened']);
    }
  }
  // The hours of a set time, in halves: the one that runs now began an hour ago.
  const half = Math.floor((new Date(now).getHours() * 60 + new Date(now).getMinutes()) / 30) / 2;
  const running = cfg.plans.startsWith('now');
  const word = { nl: 'Studeren', de: 'Lernen', fr: 'Révisions' }[cfg.lang] ?? 'Study';
  const plans = [
    ...(cfg.old ? [['evening', { nl: 'Bedtijd' }[cfg.lang] ?? 'Bedtime', [0, 1, 2, 3, 4, 5, 6], 22.5, 7, chosen.map((a) => a[0]), 0]] : []),
    ...(cfg.plans === '0' ? [] : [['study', word, running ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5], running ? Math.max(0, half - 1) : 9, running ? Math.min(23.5, half + 1.5) : 12, ['*'], cfg.plans === 'nowlocked' ? 1 : 0]]),
    ...(cfg.plans === '2' ? [['dinner', { nl: 'Eten' }[cfg.lang] ?? 'Dinner', [0, 1, 2, 3, 4, 5, 6], 18, 19, chosen.slice(0, 2).map((a) => a[0]), 1]] : []),
  ];
  for (const [id, label, days, from, to, packages, locked] of plans) {
    await h.runAsync('INSERT INTO deep_pause_schedules (id, label, days, from_hour, to_hour, packages, unbreakable, enabled) VALUES (?, ?, ?, ?, ?, ?, ?, 1)', [id, label, JSON.stringify(days), from, to, JSON.stringify(packages), locked]);
  }
  if (cfg.quiet) await h.runAsync('INSERT INTO deep_pause_sessions (id, label, started_at, ends_at, packages, unbreakable) VALUES (?, ?, ?, ?, ?, 0)', ['quiet', 'Shield up', now - 360000, now + cfg.quiet * 60000, JSON.stringify(chosen.map((a) => a[0]))]);
  // "Done for today" on the first app: `&done=1`.
  if (cfg.done) {
    const six = new Date(now); six.setHours(6, 0, 0, 0); if (six.getTime() <= now) six.setDate(six.getDate() + 1);
    await h.runAsync('INSERT INTO deep_pause_sessions (id, label, started_at, ends_at, packages, unbreakable) VALUES (?, ?, ?, ?, ?, 0)', ['today-' + chosen[0][0], 'Done for today', now - 3600000, six.getTime(), JSON.stringify([chosen[0][0]])]);
  }
}
