import { bars, dayAxis, earlierVisits, minutesPerVisit, nowPosition, visitsFor } from '../todayVisits';
import type { Interval } from '../usage';

const DAY = new Date(2026, 9, 12).getTime();
const at = (h: number, m = 0) => DAY + (h * 60 + m) * 60_000;
const iv = (pkg: string, from: number, to: number): Interval => ({ pkg, start: from, end: to });
const IG = 'com.instagram.android';

describe('visitsFor', () => {
  it('joins intervals of the same app with only a short gap into one visit', () => {
    const v = visitsFor([iv(IG, at(8, 10), at(8, 20)), iv(IG, at(8, 20) + 30_000, at(8, 31))], IG);
    expect(v).toHaveLength(1);
    expect(v[0]).toMatchObject({ at: at(8, 10), minutes: 21 });
  });

  it('starts a new visit after another app or a long gap', () => {
    const v = visitsFor(
      [iv(IG, at(8), at(8, 5)), iv('com.whatsapp', at(8, 5), at(8, 6)), iv(IG, at(8, 6), at(8, 9)), iv(IG, at(13, 40), at(14, 6))],
      IG,
    );
    expect(v.map((x) => x.minutes)).toEqual([5, 3, 26]);
  });

  it('ignores other apps', () => {
    expect(visitsFor([iv('com.whatsapp', at(9), at(10))], IG)).toEqual([]);
  });
});

describe('earlierVisits', () => {
  it('leaves out the visit the pause stands in front of', () => {
    const now = at(21, 40);
    const v = visitsFor([iv(IG, at(8, 10), at(8, 31)), iv(IG, at(21, 39), now)], IG);
    expect(earlierVisits(v, now)).toEqual([{ at: at(8, 10), minutes: 21 }]);
  });
});

describe('dayAxis', () => {
  it('runs from 06:00 to midnight with a tick every six hours', () => {
    const axis = dayAxis([{ at: at(8), minutes: 10 }], DAY);
    expect(axis.start).toBe(at(6));
    expect(axis.end).toBe(at(24));
    expect(axis.ticks.map((t) => t.label)).toEqual(['06:00', '12:00', '18:00', '24:00']);
    expect(axis.ticks[0]!.at).toBe(0);
    expect(axis.ticks[3]!.at).toBe(1);
  });

  it('starts earlier when the app was used in the night', () => {
    const axis = dayAxis([{ at: at(1, 30), minutes: 10 }], DAY);
    expect(axis.start).toBe(at(1));
    expect(axis.ticks.map((t) => t.label)).toEqual(['06:00', '12:00', '18:00', '24:00']);
  });
});

describe('bars', () => {
  const visits = [
    { at: at(8, 10), minutes: 21 },
    { at: at(13, 40), minutes: 26 },
    { at: at(14, 0), minutes: 2 },
  ];
  const axis = dayAxis(visits, DAY);

  it('places each visit on the day and scales the bars to the longest', () => {
    const b = bars(visits, axis, at(21, 40));
    expect(b[0]!.x).toBeCloseTo(130 / 1080, 5);
    expect(b[1]!.height).toBe(36);
    expect(b[2]!.height).toBeGreaterThanOrEqual(6);
  });

  it('labels the longest visits that do not crowd each other', () => {
    const b = bars(visits, axis, at(21, 40));
    expect(b.filter((x) => x.label).map((x) => x.minutes)).toEqual([21, 26]);
  });

  it('leaves the label off a bar right next to now', () => {
    const b = bars([{ at: at(21, 0), minutes: 30 }], axis, at(21, 40));
    expect(b[0]!.label).toBe(false);
  });

  it('puts now on the axis', () => {
    expect(nowPosition(axis, at(15))).toBeCloseTo(0.5, 5);
  });
});

describe('minutesPerVisit', () => {
  it('divides today’s minutes over the visits before this one', () => {
    expect(minutesPerVisit(47, 2)).toBe(24);
    expect(minutesPerVisit(47, 0)).toBeNull();
    expect(minutesPerVisit(0, 3)).toBeNull();
  });
});
