import type { DeepPauseSchedule, DeepPauseSession } from '../deepPause';
import {
  FREE_ENTITLEMENT,
  FREE_LIMITS,
  RENEWING_GRACE_MS,
  activeApps,
  activeSchedules,
  activeSessions,
  appsLeft,
  canAddSchedule,
  ownBlockCount,
  canFocusFor,
  entitlementValid,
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

const session = (id: string, unbreakable: boolean): DeepPauseSession => ({
  id,
  label: id,
  startedAt: 0,
  endsAt: 1,
  packages: ['com.instagram.android'],
  unbreakable,
});

describe('modules', () => {
  it('keeps the free modules free and asks Premium for the rest', () => {
    expect(moduleAllowed('scroll', false)).toBe(true);
    expect(moduleAllowed('ai', false)).toBe(true);
    expect(moduleAllowed('budget', false)).toBe(true);
    // Deep Pause is free up to its limits, not locked as a whole.
    expect(moduleAllowed('deep', false)).toBe(true);
    expect(moduleAllowed('feed', false)).toBe(false);
    expect(moduleAllowed('hard', false)).toBe(false);
    expect(moduleAllowed('websites', false)).toBe(false);
    expect(moduleAllowed('feed', true)).toBe(true);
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

  it('keeps the three most-used apps free, and every AI app', () => {
    const active = activeApps(apps, false, { a: 5, b: 50, c: 20, d: 40 });
    expect([...active].sort()).toEqual(['b', 'c', 'chatgpt', 'd', 'gemini']);
  });

  it('picks the same three every time when nothing was measured', () => {
    expect([...activeApps(apps, false)].sort()).toEqual(['a', 'b', 'c', 'chatgpt', 'gemini']);
  });

  it('counts only non-AI apps against the free limit', () => {
    expect(appsLeft([app('a'), app('chatgpt', 'ai')], false)).toBe(FREE_LIMITS.scrollApps - 1);
    expect(appsLeft(apps, false)).toBe(0);
    expect(appsLeft(apps, true)).toBe(Infinity);
  });
});

describe('blocks', () => {
  it('runs only the first enabled schedule, never strict, without Premium', () => {
    const list = [schedule('off', { enabled: false }), schedule('first', { unbreakable: true }), schedule('second')];
    const free = activeSchedules(list, false);
    expect(free.map((s) => s.id)).toEqual(['first']);
    expect(free[0]!.unbreakable).toBe(false);
    expect(activeSchedules(list, true)).toBe(list);
  });

  it('keeps the pact’s evening block on for free, next to the one free block', () => {
    const list = [schedule('bed'), schedule('pact', { unbreakable: true }), schedule('work')];
    const free = activeSchedules(list, false);
    expect(free.map((s) => s.id).sort()).toEqual(['bed', 'pact']);
    expect(free.every((s) => !s.unbreakable)).toBe(true);
    expect(activeSchedules([schedule('pact', { enabled: false })], false)).toEqual([]);
    expect(ownBlockCount(list)).toBe(2);
    expect(canAddSchedule(ownBlockCount([schedule('pact')]), false)).toBe(true);
  });

  it('ends a strict session when Premium ends, but not a normal focus', () => {
    const list = [session('focus', false), session('strict', true)];
    expect(activeSessions(list, false).map((s) => s.id)).toEqual(['focus']);
    expect(activeSessions(list, true)).toHaveLength(2);
  });

  it('allows one block and a 30-minute focus for free', () => {
    expect(canAddSchedule(0, false)).toBe(true);
    expect(canAddSchedule(1, false)).toBe(false);
    expect(canAddSchedule(5, true)).toBe(true);
    expect(canFocusFor(30, false)).toBe(true);
    expect(canFocusFor(35, false)).toBe(false);
    expect(canFocusFor(60, false)).toBe(false);
    expect(canFocusFor(240, true)).toBe(true);
  });
});
