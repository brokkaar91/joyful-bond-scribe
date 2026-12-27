import type { Plan } from '../plan';
import {
  FREE_APPS,
  FREE_ENTITLEMENT,
  NO_FREE_APP,
  RENEWING_GRACE_MS,
  activeApps,
  restingApps,
  entitlementValid,
  followFreeApp,
  moduleAllowed,
  type Entitlement,
} from '../premium';

const app = (pkg: string, category = 'scroll', selected = true) => ({ package: pkg, category, selected });

const schedule = (id: string, over: Partial<Plan> = {}): Plan => ({
  id,
  label: id,
  days: [1, 2, 3, 4, 5],
  fromHour: 9,
  toHour: 17,
  packages: ['com.instagram.android'],
  unbreakable: false,
  enabled: true,
  ...over,
});

describe('modules', () => {
  it('keeps the free modules free and asks Premium for the rest', () => {
    expect(moduleAllowed('ai', false)).toBe(true);
    expect(moduleAllowed('websites', false)).toBe(true);
    expect(moduleAllowed('browserAi', false)).toBe(false);
    expect(moduleAllowed('browserAi', true)).toBe(true);
  });
});

describe('entitlementValid', () => {
  const sub: Entitlement = { ...FREE_ENTITLEMENT, active: true, kind: 'subscription', expiresAt: 1_000, willRenew: true };

  it('trusts a renewing subscription for a while past its stored expiry', () => {
    expect(entitlementValid(sub, 500)).toBe(true);
    expect(entitlementValid(sub, 1_000 + RENEWING_GRACE_MS - 1)).toBe(true);
    expect(entitlementValid(sub, 1_000 + RENEWING_GRACE_MS)).toBe(false);
  });

  it('ends a cancelled subscription or trial exactly at its expiry', () => {
    const cancelled = { ...sub, willRenew: false };
    expect(entitlementValid(cancelled, 999)).toBe(true);
    expect(entitlementValid(cancelled, 1_000)).toBe(false);
    expect(entitlementValid({ ...cancelled, kind: 'trial' }, 1_000)).toBe(false);
  });

  it('never expires lifetime, and free is never valid', () => {
    expect(entitlementValid({ ...sub, kind: 'lifetime', expiresAt: null }, 9e15)).toBe(true);
    expect(entitlementValid(FREE_ENTITLEMENT, 0)).toBe(false);
  });
});

describe('activeApps', () => {
  const apps = [
    app('a'),
    app('b'),
    app('c'),
    app('d'),
    app('e', 'scroll', false),
    app('chatgpt', 'ai'),
    app('gemini', 'ai'),
  ];

  it('pauses every chosen app with Premium', () => {
    expect([...activeApps(apps, true)].sort()).toEqual(['a', 'b', 'c', 'chatgpt', 'd', 'gemini']);
  });

  it('keeps the most-used app free, and every AI app', () => {
    expect(FREE_APPS).toBe(1); // the texts say "one app"
    const active = activeApps(apps, false, { a: 5, b: 50, c: 20, d: 40 });
    expect([...active].sort()).toEqual(['b', 'chatgpt', 'gemini']);
  });

  it('picks the same one every time when nothing was measured', () => {
    expect([...activeApps(apps, false)].sort()).toEqual(['a', 'chatgpt', 'gemini']);
  });

  it('picks the best-known one when nothing was measured, as on a new phone', () => {
    const three = [app('com.google.android.youtube'), app('com.zhiliaoapp.musically'), app('com.instagram.android'), app('aaa.unknown')];
    expect([...activeApps(three, false)]).toEqual(['com.instagram.android']);
    expect([...activeApps(three.filter((a) => a.package !== 'com.instagram.android'), false)]).toEqual(['com.zhiliaoapp.musically']);
    expect([...activeApps(three, false, { 'aaa.unknown': 3 })]).toEqual(['aaa.unknown']);
  });

  it('pauses the app someone picked instead, as long as it is chosen', () => {
    const before = { a: 5, b: 50, c: 20, d: 40 };
    expect(activeApps(apps, false, before, 'c').has('c')).toBe(true);
    expect(activeApps(apps, false, before, 'c').has('b')).toBe(false);
    // e is not chosen any more: back to the most used.
    expect(activeApps(apps, false, before, 'e').has('b')).toBe(true);
    // With Premium the pick changes nothing.
    expect(activeApps(apps, true, before, 'c').size).toBe(6);
  });

  it('puts no resting app in the place of a free app switched off on purpose', () => {
    expect([...activeApps(apps, false, { b: 50 }, NO_FREE_APP)].sort()).toEqual(['chatgpt', 'gemini']);
  });

  it('names the chosen apps that rest until Premium', () => {
    const active = activeApps(apps, false, { b: 50 });
    expect(restingApps(apps, active).map((a) => a.package)).toEqual(['a', 'c', 'd']);
    expect(restingApps(apps, active, { d: 40, c: 20 }).map((a) => a.package)).toEqual(['d', 'c', 'a']);
    expect(restingApps(apps, activeApps(apps, true))).toEqual([]);
  });
});

describe('set times and the free app', () => {
  const ig = 'com.instagram.android';
  const tt = 'com.zhiliaoapp.musically';
  it('go along to another free app, and keep the old one for Premium', () => {
    const list = [schedule('night', { packages: [ig] }), schedule('both', { packages: [ig, tt] }), schedule('games', { packages: ['game'] }), schedule('all', { packages: ['*'] })];
    expect(followFreeApp(list, ig, tt)).toEqual([{ ...list[0], packages: [ig, tt] }]);
    // The old free app was switched off first: every one that names its apps gets the new one.
    expect(followFreeApp(list, null, tt).map((s) => s.id)).toEqual(['night', 'games']);
    expect(followFreeApp([{ ...list[0]!, packages: [ig, tt] }], tt, ig)).toEqual([]);
  });
});
