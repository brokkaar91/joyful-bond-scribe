import { APPS, cfg } from './phone';

const DAY = 86400000;
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const rnd = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

/** What the app would have in its database after `days` days of use. */
export async function seed(h) {
  const set = (k, v) => h.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [k, JSON.stringify(v)]);
  await set('language', cfg.lang);
  if (cfg.version) await set('trial.version', cfg.version);
  if (cfg.free) await set('trial.asFree', true);
  if (!cfg.old) await set('dealMode', cfg.deal);
  if (!cfg.onboarded) return;
  const now = Date.now();
  const started = now - cfg.days * DAY;
  const chosen = APPS.slice(0, cfg.apps);
  const usual = Object.fromEntries(APPS.map((a, i) => [a[0], Math.round([62, 48, 40, 14, 38, 16, 9, 12, 22, 6, 5, 20][i] * 1.35)]));
  await set('onboardingDone', true);
  await set('startedAt', started);
  await set('age', 22);
  await set('baseline', { capturedAt: started, phoneDailyMinutes: 318, perAppDailyMinutes: usual, daysMeasured: 7 });
  for (const [i, a] of APPS.entries()) {
    if (i < 8) await h.runAsync('INSERT INTO apps (package, label, category, selected) VALUES (?, ?, ?, ?)', [a[0], a[1], 'scroll', i < cfg.apps ? 1 : 0]);
  }
  const words = [{ times: 3, minutes: 10, from: 22.5, lock: true }, { times: 2, minutes: 10, from: 22.5, lock: true }, { times: 4, minutes: 20, from: null, lock: false }, { times: null, minutes: 15, from: 22, lock: true }, { times: 0, minutes: 10, from: 22.5, lock: true }, { times: 5, minutes: 5, from: 23, lock: true }];
  if (!cfg.old) await set('deals', { base: words[0], deals: Object.fromEntries(chosen.map((a, i) => [a[0], { deal: words[i % words.length], started: key(new Date(started)), changedAt: started }])) });
  const used = [1, 1, 1, 3, 0, 5];
  const log = {};
  for (let ago = Math.min(20, cfg.days); ago >= (cfg.used ? 0 : 1); ago--) {
    log[key(new Date(now - ago * DAY))] = Object.fromEntries(chosen.map((a, i) => {
      const w = words[i % words.length];
      const n = ago === 0 ? used[i % used.length] : w.times === null ? 4 + Math.floor(rnd(ago, i) * 4) : Math.min(w.times, Math.floor(rnd(ago, i + 3) * (w.times + 1.6)));
      return [a[0], { used: n, extra: false, until: 0, times: w.times }];
    }));
  }
  if (!cfg.old) await set('dealLog', log);
  const timers = Object.fromEntries(chosen.map((a) => [a[0], Math.max(5, Math.round((usual[a[0]] * 0.7) / 5) * 5)]));
  await set('appTimers', timers);
  const total = Object.values(timers).reduce((x, y) => x + y, 0);
  await set('budgetMin', total);
  await h.runAsync('INSERT INTO budgets (day_key, budget_min) VALUES (?, ?)', [key(new Date(started)), total]);
  if (cfg.premium) {
    await set('entitlement', { active: true, kind: cfg.trial ? 'trial' : 'subscription', productId: 'screenlimit_premium:yearly', expiresAt: now + (cfg.trial ? 29 : 200) * DAY, willRenew: true, purchasedAt: started, managementUrl: null });
    await set('blockedSites', ['reddit.com', '9gag.com']);
    await set('modules', { doomscroll: true, websites: true, hard: true, deep: true, scroll: true, budget: true, nudges: true, facts: true });
  }
  // Gambling and adult sites locked, with the key at a friend's: `&friend=Sam`.
  if (cfg.friend) {
    await set('siteGuard', { gambling: true, adult: true, lock: { since: started, until: null }, offRequestedAt: null, key: { salt: 's', code: 'c', friend: cfg.friend, since: started }, pendingKey: null, misses: [] });
  }
  if (cfg.empty) return;
  // Days that are over, as the app keeps them itself.
  for (let ago = cfg.days; ago > 10; ago--) {
    const d = new Date(now - ago * DAY);
    const per = Object.fromEntries(APPS.map((a, i) => [a[0], Math.round([62, 48, 40, 14, 38, 16, 9, 12, 22, 6, 5, 20][i] * (0.75 + rnd(ago, i) * 0.5 + ago / 90))]));
    await h.runAsync('INSERT INTO day_usage (day_key, total, per_package, opens) VALUES (?, ?, ?, ?)', [key(d), Object.values(per).reduce((x, y) => x + y, 0), JSON.stringify(per), JSON.stringify(Object.fromEntries(APPS.map((a, i) => [a[0], 6 + (i % 5)])))]);
  }
  for (let ago = Math.min(7, cfg.days); ago >= 0; ago--) {
    for (let i = 0; i < 9; i++) {
      const d = new Date(now - ago * DAY); d.setHours(7 + Math.floor(rnd(ago, i) * 16), Math.floor(rnd(i, ago) * 59));
      if (d.getTime() > now) continue;
      await h.runAsync('INSERT INTO pauses (package, ts, day_key, arm, firmness, loops, outcome) VALUES (?, ?, ?, NULL, ?, 1, ?)', [APPS[i % cfg.apps || 0][0], d.getTime(), key(d), 'balanced', rnd(ago * 3, i) > 0.42 ? 'let-go' : 'opened']);
    }
  }
  for (const [i, s] of [[{ nl: 'Bedtijd', de: 'Schlafenszeit', fr: 'Coucher' }[cfg.lang] ?? 'Bedtime', [0, 1, 2, 3, 4, 5, 6], 22.5, 7, 0], [{ nl: 'Studeren', de: 'Lernen', fr: 'Révisions' }[cfg.lang] ?? 'Study', [1, 2, 3, 4, 5], 9, 12, 1]].entries()) {
    await h.runAsync('INSERT INTO deep_pause_schedules (id, label, days, from_hour, to_hour, packages, unbreakable, enabled) VALUES (?, ?, ?, ?, ?, ?, ?, 1)', ['s' + i, s[0], JSON.stringify(s[1]), s[2], s[3], JSON.stringify(chosen.map((a) => a[0])), s[4]]);
  }
  // "Done for today" on the first app: `&done=1`.
  if (cfg.done) {
    const six = new Date(now); six.setHours(6, 0, 0, 0); if (six.getTime() <= now) six.setDate(six.getDate() + 1);
    await h.runAsync('INSERT INTO deep_pause_sessions (id, label, started_at, ends_at, packages, unbreakable) VALUES (?, ?, ?, ?, ?, 0)', ['today-' + chosen[0][0], 'Done for today', now - 3600000, six.getTime(), JSON.stringify([chosen[0][0]])]);
  }
  for (let ago = 5; ago >= 0; ago--) {
    const d = new Date(now - ago * DAY); d.setHours(21, 10);
    if (d.getTime() > now) continue;
    await h.runAsync("INSERT INTO doomscroll_sessions (day_key, package, started_at, ended_at, pauses, outcome) VALUES (?, ?, ?, ?, 1, ?)", [key(d), APPS[0][0], d.getTime(), d.getTime() + 19 * 60000, ago % 2 ? 'stopped' : 'more']);
  }
}
