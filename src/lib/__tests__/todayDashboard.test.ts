import { biggestWin, dayFraction, weekBars, whereItWent, wonBackSeries } from '../todayDashboard';
import type { DayUsage } from '../usage';

const IG = 'com.instagram.android';
const TT = 'com.zhiliaoapp.musically';
const MAPS = 'com.google.android.apps.maps';

const day = (key: string, perPackage: Record<string, number>): DayUsage => ({
  key,
  perPackage,
  total: Object.values(perPackage).reduce((a, b) => a + b, 0),
});

const today = day('2026-09-29', { [IG]: 14, [TT]: 8, [MAPS]: 30 });
const week = [
  day('2026-09-23', { [IG]: 30, [TT]: 20 }),
  day('2026-09-24', { [IG]: 25, [TT]: 10 }),
  day('2026-09-25', { [IG]: 20 }),
  day('2026-09-26', { [IG]: 18, [TT]: 12 }),
  day('2026-09-27', { [IG]: 22, [TT]: 9 }),
  day('2026-09-28', { [IG]: 16, [TT]: 11 }),
  today,
];
const chosen = new Set([IG, TT]);
const usual = { [IG]: 20, [TT]: 15 };

describe('whereItWent', () => {
  it('counts only the chosen apps, biggest first, against their usual', () => {
    const r = whereItWent({ days: [today], trendDays: week, chosen, usualPerApp: usual });
    expect(r.total).toBe(22);
    expect(r.rows.map((x) => x.packageName)).toEqual([IG, TT]);
    expect(r.rows[0]).toEqual(expect.objectContaining({ minutes: 14, deltaPct: -30 }));
    expect(r.rows[0]!.share).toBeCloseTo(14 / 22);
    expect(r.rows[0]!.trend).toEqual([30, 25, 20, 18, 22, 16, 14]);
    // 22 against a usual of 35 a day.
    expect(r.deltaPct).toBe(-37);
    expect(r.appCount).toBe(2);
  });

  it('scales the usual to the number of days', () => {
    const r = whereItWent({ days: week, trendDays: week, chosen, usualPerApp: usual });
    expect(r.rows[0]!.minutes).toBe(145);
    expect(r.rows[0]!.deltaPct).toBe(Math.round(((145 - 140) / 140) * 100));
  });

  it('shows every app when none are chosen, and no percentage without a usual', () => {
    const r = whereItWent({ days: [today], trendDays: [today], chosen: new Set(), usualPerApp: {} });
    expect(r.rows[0]!.packageName).toBe(MAPS);
    expect(r.rows[0]!.deltaPct).toBeNull();
    expect(r.deltaPct).toBeNull();
  });

  it('counts an app you did not open at all as less than usual', () => {
    // TikTok not opened once: 14 minutes against a usual 35, not against Instagram's 20 alone.
    const r = whereItWent({ days: [day('2026-09-29', { [IG]: 14 })], trendDays: week, chosen, usualPerApp: usual });
    expect(r.deltaPct).toBe(-60);
  });

  it('keeps to the limit', () => {
    const r = whereItWent({ days: [today], trendDays: [today], chosen: new Set(), usualPerApp: {}, limit: 2 });
    expect(r.rows).toHaveLength(2);
    expect(r.appCount).toBe(3);
  });
});

describe('the part of the day that has passed', () => {
  it('compares a morning with the usual morning, not a whole day', () => {
    expect(dayFraction(new Date(2026, 8, 29, 15, 0))).toBe(0.5);
    expect(dayFraction(new Date(2026, 8, 29, 6, 0))).toBe(0.1);
    expect(dayFraction(new Date(2026, 8, 29, 23, 30))).toBe(1);
    // 22 minutes by 15:00 against a usual 35 a day: 17.5 by then.
    const r = whereItWent({ days: [today], trendDays: [today], chosen, usualPerApp: usual, usualDays: 0.5 });
    expect(r.deltaPct).toBe(26);
  });
});

describe('biggestWin', () => {
  const label = (pkg: string) => (pkg === IG ? 'Instagram' : 'TikTok');

  it('names the app that dropped most', () => {
    const r = whereItWent({ days: [today], trendDays: [today], chosen, usualPerApp: usual });
    expect(biggestWin(r.rows, label)).toBe('Biggest win: TikTok, 47% less than your usual.');
  });

  it('says nothing without a real drop', () => {
    expect(biggestWin([{ packageName: IG, minutes: 20, share: 1, deltaPct: -5, trend: [] }], label)).toBeNull();
  });
});

describe('weekBars and wonBackSeries', () => {
  it('marks the days under the daily "before"', () => {
    const bars = weekBars(week, chosen, 40);
    expect(bars[0]).toEqual({ key: '2026-09-23', minutes: 50, before: 40, under: false });
    expect(bars[6]).toEqual(expect.objectContaining({ minutes: 22, under: true }));
  });

  it('counts time won back per day, never below zero', () => {
    expect(wonBackSeries(week, chosen, 40)).toEqual([0, 5, 20, 10, 9, 13, 18]);
    expect(wonBackSeries(week, chosen, 0)).toEqual([]);
  });
});
