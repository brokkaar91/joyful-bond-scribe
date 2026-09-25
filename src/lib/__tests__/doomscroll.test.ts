import {
  DEFAULT_DOOMSCROLL,
  effectiveSettings,
  firstCheckAt,
  loopsFor,
  metersLabel,
  nextCheckAt,
  summarizeWeek,
  type DoomscrollSession,
} from '../doomscroll';

const S = DEFAULT_DOOMSCROLL;
const at = (h: number, m = 0) => new Date(2026, 8, 25, h, m);

describe('firstCheckAt', () => {
  it('pauses after 15 unbroken minutes in the day', () => {
    expect(firstCheckAt(at(14, 0), S)).toEqual(at(14, 15));
  });

  it('pauses sooner late in the evening and at night', () => {
    expect(firstCheckAt(at(23, 0), S)).toEqual(at(23, 8));
    expect(firstCheckAt(new Date(2026, 8, 26, 1, 30), S)).toEqual(new Date(2026, 8, 26, 1, 38));
  });

  it('uses the evening limit once the evening starts mid-stretch', () => {
    expect(firstCheckAt(at(21, 55), S)).toEqual(at(22, 8));
    expect(firstCheckAt(at(21, 40), S)).toEqual(at(21, 55));
  });
});

describe('escalation', () => {
  it('adds one loop of the 8 per pause, up to three', () => {
    expect([0, 1, 2, 3, 7].map(loopsFor)).toEqual([1, 2, 3, 3, 3]);
  });

  it('comes back after the repeat minutes', () => {
    expect(nextCheckAt(at(14, 15), S)).toEqual(at(14, 20));
  });
});

describe('effectiveSettings', () => {
  it('gives free users the defaults, without dimming', () => {
    expect(effectiveSettings({ afterMin: 30, dim: true }, false)).toEqual({ ...S, dim: false });
  });

  it('lets Premium choose, and ignores nonsense', () => {
    expect(effectiveSettings({ afterMin: 30, nightAfterMin: 5 }, true)).toMatchObject({ afterMin: 30, nightAfterMin: 5, dim: true });
    expect(effectiveSettings({ afterMin: -3, repeatMin: 0 }, true)).toMatchObject({ afterMin: 15, repeatMin: 5 });
  });
});

describe('summarizeWeek', () => {
  const s = (h: number, minutes: number, extra: Partial<DoomscrollSession> = {}): DoomscrollSession => ({
    startedAt: at(h).getTime(),
    endedAt: at(h).getTime() + minutes * 60_000,
    pauses: 1,
    outcome: 'continued',
    mood: null,
    meters: null,
    ...extra,
  });

  it('counts stretches, the longest, stops, the time of day and how it felt', () => {
    const week = summarizeWeek([
      s(23, 40, { mood: 'worse', outcome: 'stopped' }),
      s(22, 25, { mood: 'worse' }),
      s(13, 18, { mood: 'same' }),
    ]);
    expect(week).toEqual({
      count: 3,
      longestMin: 40,
      stopped: 1,
      peak: 'late',
      mood: { answered: 3, better: 0, same: 1, worse: 2 },
    });
  });

  it('does not call one stretch a pattern', () => {
    expect(summarizeWeek([s(23, 40)]).peak).toBeNull();
    expect(summarizeWeek([]).count).toBe(0);
  });
});

describe('metersLabel', () => {
  const dec = (n: number, d: number) => n.toFixed(d);
  it('shows meters, and kilometres from a kilometre', () => {
    expect(metersLabel(84.6, dec)).toBe('85\u00A0m');
    expect(metersLabel(1234, dec)).toBe('1.2\u00A0km');
  });
});
