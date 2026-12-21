import {
  addDays,
  dayKey,
  dayLengthMs,
  endOfDay,
  inTimeWindow,
  lastDays,
  splitByDay,
  startOfDay,
  startOfWeek,
  calendarDaysBetween,
  insightsDays,
  keysBetween,
} from '../day';

describe('day boundaries', () => {
  it('startOfDay is local midnight', () => {
    const d = startOfDay(new Date(2026, 2, 15, 13, 45, 30, 500));
    expect(d.getHours()).toBe(0);
    expect(d.getMinutes()).toBe(0);
    expect(d.getSeconds()).toBe(0);
    expect(d.getMilliseconds()).toBe(0);
    expect(d.getDate()).toBe(15);
  });

  it('endOfDay is midnight of the next day', () => {
    const d = endOfDay(new Date(2026, 0, 31, 23, 59));
    expect(d.getMonth()).toBe(1);
    expect(d.getDate()).toBe(1);
    expect(d.getHours()).toBe(0);
  });

  it('dayKey is a local YYYY-MM-DD', () => {
    expect(dayKey(new Date(2026, 8, 7, 23, 30))).toBe('2026-09-07');
    // 00:30 local is still the new day even though UTC may say otherwise.
    expect(dayKey(new Date(2026, 8, 8, 0, 30))).toBe('2026-09-08');
  });

  it('startOfWeek is the Monday of that week', () => {
    // 2026-09-21 is a Monday.
    expect(dayKey(startOfWeek(new Date(2026, 8, 21, 10)))).toBe('2026-09-21');
    // Sunday belongs to the week that started the previous Monday.
    expect(dayKey(startOfWeek(new Date(2026, 8, 27, 10)))).toBe('2026-09-21');
    expect(dayKey(startOfWeek(new Date(2026, 8, 24, 10)))).toBe('2026-09-21');
  });

  it('addDays keeps the wall-clock time across a month end', () => {
    const d = addDays(new Date(2026, 0, 31, 9, 15), 1);
    expect(d.getMonth()).toBe(1);
    expect(d.getDate()).toBe(1);
    expect(d.getHours()).toBe(9);
  });

  it('a day is not always 24 hours (DST-safe)', () => {
    // In Europe/Amsterdam 2026-03-29 is 23 h and 2026-10-25 is 25 h.
    // Wherever the test runs, dayLengthMs must agree with the calendar rather
    // than assume 86 400 000 ms.
    const march = dayLengthMs(new Date(2026, 2, 29, 12));
    const october = dayLengthMs(new Date(2026, 9, 25, 12));
    for (const len of [march, october]) {
      expect(len).toBeGreaterThanOrEqual(22 * 3600_000);
      expect(len).toBeLessThanOrEqual(26 * 3600_000);
    }
    // And it always equals the real distance between the two midnights.
    const d = new Date(2026, 2, 29, 12);
    expect(march).toBe(endOfDay(d).getTime() - startOfDay(d).getTime());
  });

  it('lastDays returns n days, oldest first, ending today', () => {
    const days = lastDays(7, new Date(2026, 8, 21, 15));
    expect(days).toHaveLength(7);
    expect(days[0]!.key).toBe('2026-09-15');
    expect(days[6]!.key).toBe('2026-09-21');
  });

  it('insightsDays is the week in the title: seven full days, not today', () => {
    // A Monday morning: a calendar week would be empty here.
    const monday = new Date(2026, 11, 21, 9);
    const days = insightsDays(true, monday);
    expect(days.map((d) => d.key)).toEqual([
      '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20',
    ]);
  });

  it('insightsDays includes today while there is no full day yet', () => {
    expect(insightsDays(false, new Date(2026, 11, 21, 9)).at(-1)!.key).toBe('2026-12-21');
  });

  it('keysBetween lists every day, also over a month and a clock change', () => {
    expect(keysBetween('2026-10-24', '2026-10-26')).toEqual(['2026-10-24', '2026-10-25', '2026-10-26']);
    expect(keysBetween('2026-11-29', '2026-12-02')).toEqual(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
    expect(keysBetween('2026-12-02', '2026-12-01')).toEqual([]);
  });
});

describe('splitByDay', () => {
  it('keeps a session inside one day whole', () => {
    const out = splitByDay(new Date(2026, 8, 21, 10, 0), new Date(2026, 8, 21, 10, 30));
    expect(out).toEqual([{ key: '2026-09-21', ms: 30 * 60_000 }]);
  });

  it('splits a session that crosses midnight', () => {
    const out = splitByDay(new Date(2026, 8, 21, 23, 40), new Date(2026, 8, 22, 0, 20));
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ key: '2026-09-21', ms: 20 * 60_000 });
    expect(out[1]).toEqual({ key: '2026-09-22', ms: 20 * 60_000 });
  });

  it('splits a session spanning several days', () => {
    const out = splitByDay(new Date(2026, 8, 21, 22, 0), new Date(2026, 8, 23, 2, 0));
    expect(out.map((o) => o.key)).toEqual(['2026-09-21', '2026-09-22', '2026-09-23']);
    const total = out.reduce((a, o) => a + o.ms, 0);
    expect(total).toBe(new Date(2026, 8, 23, 2).getTime() - new Date(2026, 8, 21, 22).getTime());
  });

  it('ignores empty and reversed ranges', () => {
    expect(splitByDay(new Date(2026, 8, 21, 10), new Date(2026, 8, 21, 10))).toEqual([]);
    expect(splitByDay(new Date(2026, 8, 21, 11), new Date(2026, 8, 21, 10))).toEqual([]);
  });
});

describe('inTimeWindow', () => {
  it('handles a normal window', () => {
    expect(inTimeWindow(new Date(2026, 8, 21, 10), 9, 12)).toBe(true);
    expect(inTimeWindow(new Date(2026, 8, 21, 12), 9, 12)).toBe(false);
    expect(inTimeWindow(new Date(2026, 8, 21, 8, 59), 9, 12)).toBe(false);
  });

  it('handles quiet hours that wrap past midnight', () => {
    expect(inTimeWindow(new Date(2026, 8, 21, 23, 30), 23, 7)).toBe(true);
    expect(inTimeWindow(new Date(2026, 8, 21, 2, 0), 23, 7)).toBe(true);
    expect(inTimeWindow(new Date(2026, 8, 21, 7, 0), 23, 7)).toBe(false);
    expect(inTimeWindow(new Date(2026, 8, 21, 15, 0), 23, 7)).toBe(false);
  });
});

describe('calendarDaysBetween (audit probes)', () => {
  it('counts calendar days, not 24-hour periods', () => {
    expect(calendarDaysBetween(new Date(2026, 8, 21, 23, 0), new Date(2026, 8, 22, 8, 0))).toBe(1);
    expect(calendarDaysBetween(new Date(2026, 8, 21, 8, 0), new Date(2026, 8, 21, 23, 0))).toBe(0);
  });

  it('is exact across the short and the long daylight-saving day', () => {
    expect(calendarDaysBetween(new Date(2026, 2, 26, 12), new Date(2026, 3, 2, 12))).toBe(7);
    expect(calendarDaysBetween(new Date(2026, 9, 22, 12), new Date(2026, 9, 29, 12))).toBe(7);
    expect(calendarDaysBetween(new Date(2026, 2, 29, 0, 0), new Date(2026, 2, 30, 0, 0))).toBe(1);
  });
});
