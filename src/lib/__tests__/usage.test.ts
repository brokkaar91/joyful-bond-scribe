import { lastCompleteDays, lastDays } from '../day';
import {
  averageDaily,
  countOpens,
  dailyUsage,
  perPackageDaily,
  foregroundIntervals,
  timeBack,
  winBackOptions,
  type DayUsage,
  type UsageEvent,
} from '../usage';

const MIN = 60_000;
const H = 60 * MIN;

/** 2026-09-21 00:00 local, a Monday. */
const DAY0 = new Date(2026, 8, 21).getTime();

function ev(pkg: string, kind: UsageEvent['kind'], t: number, component = 1): UsageEvent {
  return { pkg, component, kind, t };
}

function minutes(intervals: { start: number; end: number }[]): number {
  return intervals.reduce((a, i) => a + (i.end - i.start), 0) / MIN;
}

describe('foregroundIntervals', () => {
  it('counts a simple session', () => {
    const iv = foregroundIntervals(
      [ev('ig', 'resume', DAY0 + 10 * H), ev('ig', 'pause', DAY0 + 10 * H + 25 * MIN)],
      DAY0,
      DAY0 + 24 * H,
    );
    expect(minutes(iv)).toBe(25);
  });

  it('adds nothing for a pause with no session open — the old STOPPED bug', () => {
    // The old reader treated the STOPPED that follows every PAUSED as a second
    // close, and counted it from the start of the window: days of phantom use.
    // A stray pause after a closed session must contribute nothing.
    const iv = foregroundIntervals(
      [
        ev('ig', 'resume', DAY0 + 5 * 24 * H),
        ev('ig', 'pause', DAY0 + 5 * 24 * H + 10 * MIN),
        ev('ig', 'pause', DAY0 + 5 * 24 * H + 10 * MIN + 500),
      ],
      DAY0,
      DAY0 + 7 * 24 * H,
    );
    expect(minutes(iv)).toBe(10);
  });

  it('counts an app with two activities once, not twice', () => {
    const iv = foregroundIntervals(
      [
        ev('ig', 'resume', DAY0, 1),
        ev('ig', 'resume', DAY0 + 5 * MIN, 2), // a viewer opens over the feed
        ev('ig', 'pause', DAY0 + 10 * MIN, 2),
        ev('ig', 'pause', DAY0 + 20 * MIN, 1),
      ],
      DAY0,
      DAY0 + H,
    );
    expect(minutes(iv)).toBe(20);
  });

  it('starts an already-open app at the previous event, not at the window start', () => {
    // WhatsApp closes at 10:05, then an Instagram pause arrives whose resume the
    // log no longer has. Instagram was in front from 10:05, not since midnight.
    const iv = foregroundIntervals(
      [
        ev('wa', 'resume', DAY0 + 10 * H),
        ev('wa', 'pause', DAY0 + 10 * H + 5 * MIN),
        ev('ig', 'pause', DAY0 + 10 * H + 30 * MIN),
      ],
      DAY0,
      DAY0 + 24 * H,
    );
    const ig = iv.filter((i) => i.pkg === 'ig');
    expect(minutes(ig)).toBe(25);
  });

  it('starts an app open across the window start at the window start', () => {
    const iv = foregroundIntervals([ev('ig', 'pause', DAY0 + 20 * MIN)], DAY0, DAY0 + H);
    expect(iv).toEqual([{ pkg: 'ig', start: DAY0, end: DAY0 + 20 * MIN }]);
  });

  it('counts a session still open at the end of the window up to the end', () => {
    const iv = foregroundIntervals([ev('ig', 'resume', DAY0 + 50 * MIN)], DAY0, DAY0 + H);
    expect(minutes(iv)).toBe(10);
  });

  it('closes every open session when the screen turns off', () => {
    const iv = foregroundIntervals(
      [
        ev('ig', 'resume', DAY0),
        ev('screen', 'screenOff', DAY0 + 15 * MIN),
        // No pause arrives (a reboot, a crash): without screen-off this would
        // run until the end of the window.
      ],
      DAY0,
      DAY0 + 24 * H,
    );
    expect(minutes(iv)).toBe(15);
  });

  it('leaves out ignored packages (launcher, keyboard, ScreenLimit itself)', () => {
    const iv = foregroundIntervals(
      [ev('launcher', 'resume', DAY0), ev('launcher', 'pause', DAY0 + 30 * MIN)],
      DAY0,
      DAY0 + H,
      new Set(['launcher']),
    );
    expect(iv).toEqual([]);
  });

  it('ignores events outside the window', () => {
    const iv = foregroundIntervals(
      [ev('ig', 'resume', DAY0 - 2 * H), ev('ig', 'pause', DAY0 - H)],
      DAY0,
      DAY0 + H,
    );
    expect(iv).toEqual([]);
  });

  it('does not depend on the order events arrive in', () => {
    const events = [
      ev('ig', 'pause', DAY0 + 20 * MIN),
      ev('ig', 'resume', DAY0 + 5 * MIN),
    ];
    expect(minutes(foregroundIntervals(events, DAY0, DAY0 + H))).toBe(15);
  });
});

describe('dailyUsage', () => {
  it('splits a session over midnight between both days', () => {
    const days = lastDays(2, new Date(DAY0 + 24 * H + 12 * H));
    const iv = foregroundIntervals(
      [ev('ig', 'resume', DAY0 + 23 * H + 40 * MIN), ev('ig', 'pause', DAY0 + 24 * H + 20 * MIN)],
      days[0]!.start.getTime(),
      days[1]!.end.getTime(),
    );
    const daily = dailyUsage(iv, days);
    expect(daily[0]!.perPackage.ig).toBe(20);
    expect(daily[1]!.perPackage.ig).toBe(20);
  });

  it('rounds the total once, from milliseconds', () => {
    const days = lastDays(1, new Date(DAY0 + 12 * H));
    // Three apps of 40 s each: individually 1 minute each after rounding,
    // but together 2 minutes, not 3.
    const iv = [
      { pkg: 'a', start: DAY0, end: DAY0 + 40_000 },
      { pkg: 'b', start: DAY0 + MIN, end: DAY0 + MIN + 40_000 },
      { pkg: 'c', start: DAY0 + 2 * MIN, end: DAY0 + 2 * MIN + 40_000 },
    ];
    expect(dailyUsage(iv, days)[0]!.total).toBe(2);
  });

  it('returns an empty day for days with no use', () => {
    const days = lastDays(3, new Date(DAY0 + 12 * H));
    const daily = dailyUsage([], days);
    expect(daily).toHaveLength(3);
    expect(daily.every((d) => d.total === 0)).toBe(true);
  });
});

describe('averageDaily', () => {
  const day = (total: number, perPackage: Record<string, number> = {}) => ({
    key: 'x',
    total,
    perPackage,
  });

  it('averages over the days the phone was used, not over 7', () => {
    // Only 3 days of history: dividing by 7 would more than halve the average.
    const days = [day(0), day(0), day(0), day(0), day(120), day(180), day(240)];
    expect(averageDaily(days)).toEqual({ minutes: 180, days: 3 });
  });

  it('averages only the chosen apps, counting a day the app was unused as 0', () => {
    const days = [day(200, { ig: 60 }), day(100, {})];
    expect(averageDaily(days, new Set(['ig']))).toEqual({ minutes: 30, days: 2 });
  });

  it('is zero with no history at all', () => {
    expect(averageDaily([])).toEqual({ minutes: 0, days: 0 });
  });
});

describe('perPackageDaily', () => {
  it('agrees with averageDaily for every single app', () => {
    const days: DayUsage[] = [
      { key: 'a', total: 200, perPackage: { ig: 60, tt: 30 } },
      { key: 'b', total: 100, perPackage: { ig: 20 } },
      { key: 'c', total: 0, perPackage: {} },
    ];
    const per = perPackageDaily(days);
    expect(per).toEqual({ ig: 40, tt: 15 });
    for (const pkg of ['ig', 'tt']) {
      expect(per[pkg]).toBe(averageDaily(days, new Set([pkg])).minutes);
    }
  });

  it('is empty with no history', () => {
    expect(perPackageDaily([])).toEqual({});
  });
});

describe('winBackOptions', () => {
  it('never offers more than someone actually uses', () => {
    expect(winBackOptions(90)).toEqual([30, 60]);
    expect(winBackOptions(300)).toEqual([30, 60, 120]);
  });

  it('offers half for light use, and nothing for almost none', () => {
    expect(winBackOptions(20)).toEqual([10]);
    expect(winBackOptions(5)).toEqual([]);
  });
});

describe('timeBack', () => {
  const pkgs = new Set(['ig']);
  const day = (ig: number) => ({ key: 'x', total: ig + 30, perPackage: { ig } });

  it('adds up how far each day stayed under the baseline', () => {
    const res = timeBack(120, [day(90), day(60)], pkgs);
    expect(res).toEqual({ totalMinutes: 90, perDayMinutes: 45, days: 2 });
  });

  it('never counts a day above the baseline as negative', () => {
    expect(timeBack(60, [day(120), day(30)], pkgs).totalMinutes).toBe(30);
  });

  it('claims nothing without a baseline or without days', () => {
    expect(timeBack(0, [day(10)], pkgs).totalMinutes).toBe(0);
    expect(timeBack(120, [], pkgs)).toEqual({ totalMinutes: 0, perDayMinutes: 0, days: 0 });
  });
});

describe('lastCompleteDays', () => {
  it('ends with yesterday, so a half-finished today never drags an average down', () => {
    const days = lastCompleteDays(7, new Date(2026, 8, 21, 15));
    expect(days).toHaveLength(7);
    expect(days[6]!.key).toBe('2026-09-20');
    expect(days[0]!.key).toBe('2026-09-14');
  });

  it('is right just after midnight too', () => {
    const days = lastCompleteDays(1, new Date(2026, 8, 21, 0, 5));
    expect(days[0]!.key).toBe('2026-09-20');
  });
});

describe('countOpens (audit of the "times opened" counter)', () => {
  const T = 1_800_000_000_000;
  const S = 1000;
  it('counts a visit once, even with our pause or an activity hand-over in between', () => {
    const opens = countOpens([
      { pkg: 'ig', start: T, end: T + 2 * S },
      // our pause was in front for 10 s (ignored package: a gap), then "Open anyway"
      { pkg: 'ig', start: T + 12 * S, end: T + 300 * S },
      { pkg: 'tt', start: T + 301 * S, end: T + 400 * S },
      { pkg: 'ig', start: T + 401 * S, end: T + 500 * S },
      // back after ten minutes away: a new open
      { pkg: 'ig', start: T + 1100 * S, end: T + 1200 * S },
    ]);
    expect(opens.map((o) => o.pkg)).toEqual(['ig', 'tt', 'ig', 'ig']);
  });

  it('adds the opens to each day', () => {
    const DAY0 = new Date(2026, 8, 21).getTime();
    const days = [{ key: '2026-09-21', start: new Date(DAY0), end: new Date(DAY0 + 86_400_000) }];
    const d = dailyUsage(
      [
        { pkg: 'ig', start: DAY0 + 3_600_000, end: DAY0 + 3_700_000 },
        { pkg: 'ig', start: DAY0 + 7_200_000, end: DAY0 + 7_300_000 },
      ],
      days,
    );
    expect(d[0]!.opens).toEqual({ ig: 2 });
  });
});
