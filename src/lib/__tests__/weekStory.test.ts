import { appSplit, buildWeekStory, heatmap, keyStart, pauseRanking, peakHour, visits, type StoryInput } from '../weekStory';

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
    feedSkips: 23,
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
      input({ days: KEYS.map((key) => ({ key, total: 0 })), previousDays: KEYS.map((key) => ({ key, total: 0 })), beforeDaily: 0, history: [], pauses: { total: 0, letGo: 0 }, feedSkips: 0, scrollsStopped: 0, ai: { thoughtFirst: 0, solvedAlone: 0 } }),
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
