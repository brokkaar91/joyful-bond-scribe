import type { DeepPauseSchedule } from '../deepPause';
import type { HardBlockRule } from '../hardBlock';
import {
  FREE_APPS,
  FREE_ENTITLEMENT,
  NO_FREE_APP,
  RENEWING_GRACE_MS,
  activeApps,
  activeRules,
  activeSchedules,
  restingApps,
  entitlementValid,
  followFreeApp,
  moduleAllowed,
  type Entitlement,
} from '../premium';

const app = (pkg: string, category = 'scroll', selected = true) => ({ package: pkg, category, selected });

const schedule = (id: string, over: Partial<DeepPauseSchedule> = {}): DeepPauseSchedule => ({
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
    expect(moduleAllowed('scroll', false)).toBe(true);
    expect(moduleAllowed('ai', false)).toBe(true);
    expect(moduleAllowed('budget', false)).toBe(true);
    // Deep Pause is free up to its limits, not locked as a whole.
    expect(moduleAllowed('deep', false)).toBe(true);
    expect(moduleAllowed('hard', false)).toBe(true);
    expect(moduleAllowed('websites', false)).toBe(true);
    expect(moduleAllowed('browserAi', false)).toBe(false);
    expect(moduleAllowed('hard', true)).toBe(true);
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

describe('blocks', () => {
  const ig = 'com.instagram.android';
  const tt = 'com.zhiliaoapp.musically';

  it('runs every block with Premium, untouched', () => {
    const list = [schedule('night', { packages: [ig, tt], unbreakable: true }), schedule('work')];
    expect(activeSchedules(list, true, new Set())).toBe(list);
  });

  it('closes only the free app without Premium, in as many blocks as it is in, and keeps the lock', () => {
    const list = [
      schedule('night', { packages: [ig, tt], unbreakable: true }),
      schedule('work', { packages: [ig] }),
      schedule('tiktok', { packages: [tt] }),
      schedule('off', { packages: [ig], enabled: false }),
    ];
    const free = activeSchedules(list, false, new Set([ig]));
    expect(free.map((s) => s.id)).toEqual(['night', 'work', 'off']);
    expect(free.map((s) => s.packages)).toEqual([[ig], [ig], [ig]]);
    expect(free.map((s) => s.unbreakable)).toEqual([true, false, false]);
    // The block itself is not changed: with Premium TikTok closes again.
    expect(list[0]!.packages).toEqual([ig, tt]);
    // No free app at all: nothing closes.
    expect(activeSchedules(list, false, new Set())).toEqual([]);
  });

  it('takes the blocks along to another free app, and keeps the old one for Premium', () => {
    const list = [schedule('night', { packages: [ig] }), schedule('both', { packages: [ig, tt] }), schedule('games', { packages: ['game'] })];
    expect(followFreeApp(list, ig, tt)).toEqual([{ ...list[0], packages: [ig, tt] }]);
    // The old free app was switched off first: every block gets the new one.
    expect(followFreeApp(list, null, tt).map((s) => s.id)).toEqual(['night', 'games']);
    const moved = [{ ...list[0]!, packages: [ig, tt] }];
    expect(activeSchedules(moved, false, new Set([tt]))[0]!.packages).toEqual([tt]);
    expect(followFreeApp(moved, tt, ig)).toEqual([]);
  });

  it('locks only the free app by itself, also in a rule loosened today', () => {
    const rule: HardBlockRule = {
      id: 'r', trigger: 'always', packages: [ig, tt], firmness: 'until-rule-ends', enabled: true, effectiveFrom: 0,
      previous: [{ trigger: 'after-23', packages: [tt, ig], firmness: 'until-rule-ends', enabled: true }],
    };
    const [free] = activeRules([rule], false, new Set([ig]));
    expect(free!.packages).toEqual([ig]);
    expect(free!.previous![0]!.packages).toEqual([ig]);
    expect(activeRules([rule], true, new Set([ig]))[0]).toBe(rule);
  });
});
