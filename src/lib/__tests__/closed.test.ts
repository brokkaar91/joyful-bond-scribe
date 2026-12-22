import { NOTHING_CLOSED, closedNow, notTodayUntil, tidyClosed, type ClosedApps } from '../closed';

const IG = 'com.instagram.android';
const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m);
const ask = (apps: Partial<ClosedApps>, over: object = {}) =>
  closedNow({ packageName: IG, now: at(14, 20), apps: { ...NOTHING_CLOSED, ...apps }, timeUp: false, entitled: true, block: null, ...over });

describe('not today anymore', () => {
  it('lasts until 06:00 the next morning, and after midnight that same morning', () => {
    expect(notTodayUntil(at(14, 21, 30))).toBe(at(15, 6).getTime());
    expect(notTodayUntil(at(15, 0, 40))).toBe(at(15, 6).getTime());
    expect(notTodayUntil(at(15, 6))).toBe(at(16, 6).getTime());
  });
});

describe('why an app is closed', () => {
  it('is open when nothing says otherwise', () => {
    expect(ask({})).toBeNull();
    expect(ask({ closed: ['other'], notToday: { [IG]: at(14, 6).getTime() } })).toBeNull();
  });
  it('stays closed for good when the user closed it, whatever else runs', () => {
    expect(ask({ closed: [IG], notToday: { [IG]: at(15, 6).getTime() } })).toEqual({ why: 'closed', until: null });
  });
  it('closes when the time is up only where that is switched on, with Premium', () => {
    expect(ask({ whenUp: [IG] })).toBeNull();
    expect(ask({}, { timeUp: true })).toBeNull();
    expect(ask({ whenUp: [IG] }, { timeUp: true, entitled: false })).toBeNull();
    expect(ask({ whenUp: [IG] }, { timeUp: true })).toEqual({ why: 'time-up', until: at(15, 0).getTime() });
  });
  it('names the reason that lasts longest, so the time on the screen is true', () => {
    const focus = { kind: 'focus' as const, until: at(14, 21).getTime(), label: 'Focus' };
    expect(ask({}, { block: focus })).toMatchObject({ why: 'focus', until: at(14, 21).getTime() });
    expect(ask({ notToday: { [IG]: at(15, 6).getTime() } }, { block: focus })?.why).toBe('not-today');
    const night = { kind: 'moment' as const, until: at(15, 7).getTime(), label: 'Night' };
    expect(ask({ notToday: { [IG]: at(15, 6).getTime() }, whenUp: [IG] }, { block: night, timeUp: true })).toMatchObject({ why: 'moment', label: 'Night' });
  });
});

it('forgets apps that are no longer chosen, and a "not today" that is over', () => {
  const now = at(15, 8).getTime();
  expect(tidyClosed({ closed: [IG, 'x'], whenUp: ['x'], notToday: { [IG]: at(15, 6).getTime() } }, [IG], now)).toEqual({ closed: [IG], whenUp: [], notToday: {} });
});
