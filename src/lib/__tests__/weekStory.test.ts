import { appSplit, buildWeekStory, heatmap, keyStart, pauseRanking, peakHour, visits, weekHistory, type StoryInput } from '../weekStory';
import type { DayUsage } from '../usage';

const KEYS = ['2026-09-28', '2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04'];
const at = (key: string, h: number, m = 0) => keyStart(key) + (h * 60 + m) * 60_000;
const MIN = 60_000;

function input(over: Partial<StoryInput> = {}): StoryInput {
  return {
    days: KEYS.map((key, i) => ({ key, total: [102, 98, 71, 105, 98, 120, 64][i]! })),
    previousDays: KEYS.map((key, i) => ({ key, total: [130, 118, 125, 140, 110, 150, 102][i]! })),
    intervals: [],
    limitMin: 105,
    beforeDaily: 165,
    pauses: { total: 41, letGo: 27 },
    scrollsStopped: 6,
    ai: { thoughtFirst: 7, solvedAlone: 4 },
    labArms: [],
    history: [
      { week: '2026-09-07', avg: 148 },
      { week: '2026-09-14', avg: 131 },
      { week: '2026-09-21', avg: 125 },
    ],
    goalWeekly: 210,
    age: 22,
    spentOn: ['sport', 'sleep'],
    ...over,
  };
}

describe('week story numbers', () => {
  const s = buildWeekStory(input());

  it('adds up the week against before and last week', () => {
    expect(s.avg).toBe(94);
    expect(s.previousAvg).toBe(125);
    expect(s.wonBack).toBe((165 - 94) * 7);
    expect(s.best).toBe(6);
    expect(s.hardest).toBe(5);
    expect(s.onTrack).toBe(6);
  });

  it('knows the best week, the streaks and the years', () => {
    expect(s.bestWeek).toBe(true);
    expect(s.improvingStreak).toBe(3);
    // Week 1 won back (165-148)*7 = 119 min, under the 210 goal; the next three made it.
    expect(s.goalStreak).toBe(3);
    expect(s.years!.before).toBeCloseTo(9.97, 1);
    expect(s.years!.back).toBeCloseTo(4.3, 1);
  });

  it('never invents a "before" it does not have', () => {
    const none = buildWeekStory(input({ beforeDaily: 0 }));
    expect(none.wonBack).toBe(0);
    expect(none.years).toBeNull();
    expect(none.screens).not.toContain('years');
    expect(none.goalStreak).toBe(0);
  });
});

describe('visits and hours', () => {
  it('joins short gaps in the same app into one visit', () => {
    const v = visits([
      { pkg: 'a', start: 0, end: 5 * MIN },
      { pkg: 'a', start: 5 * MIN + 20_000, end: 9 * MIN },
      { pkg: 'b', start: 10 * MIN, end: 11 * MIN },
    ]);
    expect(v).toEqual([
      { pkg: 'a', start: 0, end: 9 * MIN },
      { pkg: 'b', start: 10 * MIN, end: 11 * MIN },
    ]);
  });

  it('splits time at each hour and finds the peak', () => {
    const grid = heatmap([{ pkg: 'a', start: at(KEYS[1]!, 22, 30), end: at(KEYS[1]!, 23, 15) }], KEYS);
    expect(Math.round(grid[1]![22]!)).toBe(30);
    expect(Math.round(grid[1]![23]!)).toBe(15);
    const weekdayNights = KEYS.map((k) => ({ pkg: 'a', start: at(k, 22), end: at(k, 22, 40) })).filter((_, i) => i < 5);
    expect(peakHour(heatmap(weekdayNights, KEYS), KEYS)).toEqual({ hour: 22, scope: 'weekdays' });
  });

  it('counts opens, the gap between them, the longest and the quick ones', () => {
    const iv = [
      { pkg: 'a', start: at(KEYS[5]!, 21, 14), end: at(KEYS[5]!, 22, 3) },
      ...Array.from({ length: 12 }, (_, i) => ({ pkg: 'b', start: at(KEYS[i % 7]!, 9, i), end: at(KEYS[i % 7]!, 9, i) + 30_000 })),
    ];
    const s = buildWeekStory(input({ intervals: iv }));
    expect(s.reach.longest).toMatchObject({ pkg: 'a' });
    expect(Math.round((s.reach.longest!.end - s.reach.longest!.start) / MIN)).toBe(49);
    expect(s.autopilot.quick).toBe(12);
    expect(s.screens).toEqual(expect.arrayContaining(['reach', 'autopilot']));
  });
});

describe('screens', () => {
  it('ranks pauses only once they were tried enough', () => {
    expect(
      pauseRanking([
        { id: 'breathing8', alpha: 9, beta: 4 },
        { id: 'factFirst', alpha: 4, beta: 6 },
        { id: 'dark8', alpha: 1, beta: 2 },
      ]).map((a) => a.id),
    ).toEqual(['breathing8', 'factFirst']);
  });

  it('leaves out what it cannot show, and always ends on "spent"', () => {
    const thin = buildWeekStory(
      input({ days: KEYS.map((key) => ({ key, total: 0 })), previousDays: KEYS.map((key) => ({ key, total: 0 })), beforeDaily: 0, history: [], pauses: { total: 0, letGo: 0 }, scrollsStopped: 0, ai: { thoughtFirst: 0, solvedAlone: 0 } }),
    );
    expect(thin.screens).toEqual(['spent']);
    const full = buildWeekStory(input());
    expect(full.screens[0]).toBe('number');
    expect(full.screens[full.screens.length - 1]).toBe('spent');
    expect(full.screens.length).toBeLessThanOrEqual(10);
  });
});

describe('week report (WR2A)', () => {
  const app = (pkg: string, minutes: number, previous: number) => ({ pkg, label: pkg, minutes, previous });

  it('keeps up to four apps, biggest first, and folds the rest into one row', () => {
    const four = appSplit([app('a', 10, 5), app('b', 40, 50), app('c', 20, 20), app('d', 5, 0)]);
    expect(four.map((a) => a.pkg)).toEqual(['b', 'c', 'a', 'd']);
    expect(four.some((a) => a.other)).toBe(false);
    const six = appSplit([app('a', 10, 5), app('b', 40, 50), app('c', 20, 20), app('d', 5, 0), app('e', 3, 9), app('f', 0, 0)]);
    expect(six).toHaveLength(4);
    expect(six.at(-1)).toMatchObject({ other: true, minutes: 8, previous: 9 });
  });

  it('says per day whether it stayed within the limit, and nothing without one', () => {
    const s = buildWeekStory(input({ limitMin: 100 }));
    expect(s.timerDays).toEqual([false, true, true, false, true, false, true]);
    expect(buildWeekStory(input({ limitMin: 0 })).timerDays.every((d) => d === null)).toBe(true);
    const gap = buildWeekStory(input({ days: KEYS.map((key, i) => ({ key, total: i === 2 ? 0 : 50 })) }));
    expect(gap.timerDays.at(2)).toBeNull();
  });

  it('compares won back with the week before, only when both are known', () => {
    expect(buildWeekStory(input()).wonBackChange).toBe((125 - 94) * 7);
    expect(buildWeekStory(input({ beforeDaily: 0 })).wonBackChange).toBeNull();
    expect(buildWeekStory(input({ previousDays: KEYS.map((key) => ({ key, total: 0 })) })).wonBackChange).toBeNull();
  });

  it('takes opens from Android when it has them, and has no week before without', () => {
    expect(buildWeekStory(input({ opensPerDay: { now: 31, previous: 37 } })).opens).toEqual({ now: 31, previous: 37 });
    expect(buildWeekStory(input()).opens.previous).toBeNull();
  });

  it('adds the week up per hour of the day', () => {
    const iv = [{ pkg: 'x', start: at(KEYS[0]!, 22, 0), end: at(KEYS[0]!, 22, 30) }, { pkg: 'x', start: at(KEYS[3]!, 22, 10), end: at(KEYS[3]!, 22, 40) }];
    const s = buildWeekStory(input({ intervals: iv }));
    expect(s.hours).toHaveLength(24);
    expect(s.hours.at(22)).toBe(60);
    expect(s.hours.reduce((a, b) => a + b, 0)).toBe(60);
  });
});

describe('honest numbers (audit 2026-12-21)', () => {
  const totals = (list: number[]) => KEYS.map((key, i) => ({ key, total: list[i]! }));

  it('a day without data is not a day of 0 minutes', () => {
    // The phone was off for two days, or Android had already forgotten them.
    const s = buildWeekStory(input({ days: totals([0, 0, 60, 60, 60, 60, 60]).map((d, i) => ({ ...d, measured: i > 1 })) }));
    expect(s.avg).toBe(60);
    expect(s.wonBack).toBe(5 * (165 - 60));
    expect(s.best).toBe(2);
    expect(s.timerDays.slice(0, 2)).toEqual([null, null]);
  });

  it('a whole day without one of your apps does count, as the best day', () => {
    const s = buildWeekStory(input({ days: totals([60, 60, 0, 60, 60, 60, 60]).map((d) => ({ ...d, measured: true })) }));
    expect(s.best).toBe(2);
    expect(s.wonBack).toBe(6 * (165 - 60) + 165);
  });

  it('only full days with ScreenLimit win time back', () => {
    // Started on Thursday: the days before it are the comparison, not a win.
    const s = buildWeekStory(input({ days: totals([20, 20, 20, 100, 100, 100, 100]).map((d, i) => ({ ...d, counts: i > 2 })) }));
    expect(s.wonBack).toBe(4 * (165 - 100));
    expect(s.years!.now).toBeCloseTo(buildWeekStory(input({ days: totals([100, 100, 100, 100, 100, 100, 100]) })).years!.now, 5);
    expect(s.timerDays.slice(0, 3)).toEqual([null, null, null]);
    // A week before ScreenLimit cannot have won back anything to compare with.
    expect(buildWeekStory(input({ previousDays: input().previousDays.map((d) => ({ ...d, counts: false })) })).wonBackChange).toBeNull();
  });

  it('a day above "before" is a zero, not a debt', () => {
    const s = buildWeekStory(input({ days: totals([300, 65, 165, 165, 165, 165, 165]) }));
    expect(s.wonBack).toBe(100);
  });

  it('does not put a half-remembered week next to a whole one', () => {
    const half = input().previousDays.map((d, i) => ({ ...d, measured: i > 4 }));
    const s = buildWeekStory(input({ previousDays: half }));
    expect(s.previousAvg).toBe(0);
    expect(s.comparable).toBe(false);
    expect(buildWeekStory(input()).comparable).toBe(true);
  });

  it('judges the limit on the apps that have one', () => {
    // 90 minutes of chat without a limit do not break a 60-minute limit on Instagram.
    const s = buildWeekStory(input({ limitMin: 60, days: KEYS.map((key) => ({ key, total: 140, limited: 50, measured: true })) }));
    expect(s.timerDays.every((d) => d === true)).toBe(true);
  });
});

describe('weekHistory', () => {
  const chosen = new Set(['a']);
  const day = (daysAgo: number, min: number): DayUsage => {
    const d = new Date(2026, 9, 5 - daysAgo);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { key, perPackage: { a: min }, total: min > 0 ? min + 30 : 0 };
  };
  const long = new Date(2025, 0, 1).getTime();

  it('gives one average per week, oldest first, without overlap', () => {
    const days = [...Array.from({ length: 7 }, (_, i) => day(21 - i, 100)), ...Array.from({ length: 7 }, (_, i) => day(14 - i, 60))];
    expect(weekHistory(days, chosen, long).map((w) => w.avg)).toEqual([100, 60]);
  });

  it('leaves out weeks from before ScreenLimit, and weeks with hardly any data', () => {
    const days = [...Array.from({ length: 7 }, (_, i) => day(21 - i, 100)), ...Array.from({ length: 7 }, (_, i) => day(14 - i, 60))];
    expect(weekHistory(days, chosen, new Date(2026, 9, 5 - 17).getTime()).map((w) => w.avg)).toEqual([60]);
    const thin = Array.from({ length: 7 }, (_, i) => day(7 - i, i < 3 ? 50 : 0));
    expect(weekHistory(thin, chosen, long)).toEqual([]);
  });
});
