import type { DeepPauseSchedule, DeepPauseSession } from '../deepPause';
import { NOTHING_CLOSED } from '../closed';
import {
  GRANTS, firstGrant, grantIndex, grantOf, homeNow, momentName, momentsWith, momentsWithout, morningAfter, runningBlocks, spread, stepHour, togetherStops,
} from '../simple';

const night: DeepPauseSchedule = { id: 'n', label: 'Night', days: [0, 1, 2, 3, 4, 5, 6], fromHour: 22.5, toHour: 7, packages: ['a', 'b'], unbreakable: false, enabled: true };
const noon = new Date(2026, 11, 21, 12, 0);
const focus = (over: Partial<DeepPauseSession> = {}): DeepPauseSession => ({
  id: 'f', label: 'Focus', startedAt: noon.getTime() - 60_000, endsAt: noon.getTime() + 30 * 60_000, packages: ['a', 'b'], unbreakable: false, ...over,
});
const home = (over: Partial<Parameters<typeof homeNow>[0]> = {}) =>
  homeNow({
    apps: [{ package: 'a', label: 'A' }, { package: 'b', label: 'B' }],
    active: new Set(['a', 'b']), timers: { a: 60, b: 20 }, closedApps: NOTHING_CLOSED, used: { a: 39, b: 11 }, blocks: [], now: noon, entitled: true, ...over,
  });

describe('the slider', () => {
  test('closed, minutes, free', () => {
    expect(grantOf('a', { a: 30 }, ['a'])).toBe('closed');
    expect(grantOf('a', { a: 30 }, [])).toBe(30);
    expect(grantOf('a', { a: 0 }, [])).toBe('free');
  });
  test('minutes from the other version land on the nearest stop', () => {
    expect(GRANTS[grantIndex(55)]).toBe(60);
    expect(GRANTS[grantIndex(240)]).toBe(120);
    expect(grantIndex('closed')).toBe(0);
    expect(grantIndex('free')).toBe(GRANTS.length - 1);
    expect(firstGrant(0)).toBe(30);
  });
});

describe('time together', () => {
  test('adds up, follows the use, at least five minutes each', () => {
    const s = spread(160, { a: 72, b: 58, c: 60, d: 2 }, ['a', 'b', 'c', 'd']);
    expect(Object.values(s).reduce((x, y) => x + y, 0)).toBe(160);
    expect(s.a).toBeGreaterThan(s.b!);
    expect(s.d).toBeGreaterThanOrEqual(5);
  });
  test('nothing measured: the same for each', () => {
    expect(spread(60, {}, ['a', 'b', 'c'])).toEqual({ a: 20, b: 20, c: 20 });
    expect(spread(5, {}, ['a', 'b'])).toEqual({ a: 5, b: 5 });
    expect(spread(60, {}, [])).toEqual({});
  });
  test('the stops start above five minutes each and end at what it is now', () => {
    const stops = togetherStops(4, 222);
    expect(stops[0]).toBe(20);
    expect(stops[stops.length - 1]).toBe(230);
    expect(togetherStops(1, 0)).toHaveLength(7);
  });
});

describe('the ring', () => {
  test('time left is what the rows add up to', () => {
    const { ring, rows } = home();
    expect(ring).toEqual({ kind: 'left', minutes: 30, share: 30 / 80 });
    expect(rows.map((r) => r.leftMin)).toEqual([21, 9]);
  });
  test('nothing left, every app free, no apps', () => {
    expect(home({ used: { a: 90, b: 20 } }).ring).toEqual({ kind: 'up' });
    expect(home({ timers: { a: 0, b: 0 } }).ring).toEqual({ kind: 'used', minutes: 50 });
    expect(home({ apps: [] }).ring).toEqual({ kind: 'empty' });
  });
  test('an app closed until 06:00 takes its minutes out', () => {
    const closedApps = { ...NOTHING_CLOSED, notToday: { a: noon.getTime() + 1000 } };
    expect(home({ closedApps }).ring).toMatchObject({ kind: 'left', minutes: 9 });
  });
  test('without Premium the fourth app rests and does not count', () => {
    const { ring, rows } = home({ active: new Set(['a']), entitled: false });
    expect(ring).toMatchObject({ minutes: 21 });
    expect(rows[1]!.resting).toBe(true);
  });
  test('a Focus locks everything; a block on one app only that one', () => {
    expect(home({ blocks: runningBlocks([focus()], [], noon) }).ring).toMatchObject({ kind: 'locked', why: 'focus', until: focus().endsAt });
    const one = home({ blocks: runningBlocks([focus({ packages: ['a'] })], [], noon) });
    expect(one.ring).toMatchObject({ kind: 'left', minutes: 9 });
    expect(one.rows[0]!.closed?.why).toBe('focus');
  });
  test('a Focus inside a moment: open again when the moment ends', () => {
    const late = new Date(2026, 11, 21, 23, 0);
    const blocks = runningBlocks([focus({ startedAt: late.getTime(), endsAt: late.getTime() + 900_000 })], [night], late);
    expect(home({ blocks, now: late }).ring).toMatchObject({ kind: 'locked', why: 'focus', until: new Date(2026, 11, 22, 7, 0).getTime() });
  });
  test('a block all day, every day, has no end; on Mondays it ends at midnight', () => {
    const always = { ...night, fromHour: 0, toHour: 24 };
    expect(runningBlocks([], [always], noon)[0]!.until).toBe(Infinity);
    expect(home({ blocks: runningBlocks([], [always], noon) }).ring).toMatchObject({ kind: 'locked', until: null });
    expect(runningBlocks([], [{ ...always, days: [1] }], noon)[0]!.until).toBe(new Date(2026, 11, 22).getTime());
  });
});

describe('moments', () => {
  test('until tomorrow morning', () => {
    expect(morningAfter([], noon)).toEqual(new Date(2026, 11, 22, 7, 0));
    expect(morningAfter([{ ...night, toHour: 6.5 }], noon)).toEqual(new Date(2026, 11, 22, 6, 30));
    expect(morningAfter([], new Date(2026, 11, 22, 1, 0))).toEqual(new Date(2026, 11, 22, 7, 0));
    expect(morningAfter([], new Date(2026, 11, 22, 6, 55))).toEqual(new Date(2026, 11, 23, 7, 0));
  });
  test('named after their hours', () => {
    expect([momentName(22.5, 7), momentName(9, 12), momentName(13, 16), momentName(18, 20)]).toEqual(['night', 'morning', 'afternoon', 'evening']);
  });
  test('half hours, around midnight, never empty', () => {
    expect(stepHour(0, -1, 7)).toBe(23.5);
    expect(stepHour(23.5, 1, 7)).toBe(0);
    expect(stepHour(6.5, 1, 7)).toBe(7.5);
  });
  test('a new app joins the moments about all apps; a removed one leaves', () => {
    const study = { ...night, id: 's', packages: ['a'] };
    expect(momentsWith([night, study], ['a', 'b'], 'c').map((s) => s.packages)).toEqual([['a', 'b', 'c']]);
    expect(momentsWithout([night, study], 'a').map((s) => s.packages)).toEqual([['b'], []]);
  });
});
