import {
  DEFAULT_DOOMSCROLL,
  effectiveSettings,
  continueRun,
  firstCheckAt,
  isScrolling,
  loopsFor,
  metersLabel,
  nextCheckAt,
  nextSampleAt,
  sampleRun,
  startRun,
  summarizeWeek,
  type ScrollRun,
  type DoomscrollSession,
} from '../doomscroll';

// The evening limit only differs when someone picks it (Premium).
const S = { ...DEFAULT_DOOMSCROLL, nightAfterMin: 10 };
const at = (h: number, m = 0) => new Date(2026, 8, 25, h, m);

describe('firstCheckAt', () => {
  it('pauses after 15 unbroken minutes in the day', () => {
    expect(firstCheckAt(at(14, 0), S)).toEqual(at(14, 15));
  });

  it('pauses sooner late in the evening and at night', () => {
    expect(firstCheckAt(at(23, 0), S)).toEqual(at(23, 10));
    expect(firstCheckAt(new Date(2026, 8, 26, 1, 30), S)).toEqual(new Date(2026, 8, 26, 1, 40));
  });

  it('uses the evening limit once the evening starts mid-stretch', () => {
    expect(firstCheckAt(at(22, 55), S)).toEqual(at(23, 10));
    expect(firstCheckAt(at(22, 40), S)).toEqual(at(22, 55));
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
    expect(effectiveSettings({ afterMin: 30, dim: true }, false)).toEqual({ ...DEFAULT_DOOMSCROLL, dim: false });
  });

  it('lets Premium choose, and ignores nonsense', () => {
    expect(effectiveSettings({ afterMin: 30, nightAfterMin: 5 }, true)).toMatchObject({ afterMin: 30, nightAfterMin: 5, dim: true });
    // The old 8-minute evening choice becomes the default (Geoff, 2026-12-18).
    expect(effectiveSettings({ nightAfterMin: 8 }, true).nightAfterMin).toBe(15);
    // Free: 15 minutes, day and evening, no dimming.
    expect(effectiveSettings({ afterMin: 10, nightAfterMin: 5 }, false)).toMatchObject({ afterMin: 15, nightAfterMin: 15, dim: false });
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
      s(0, 25, { mood: 'worse' }),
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

  it('shows feet, and miles from a mile, only where people measure that way', () => {
    expect(metersLabel(84, dec, true)).toBe('276\u00A0ft');
    expect(metersLabel(2000, dec, true)).toBe('1.2\u00A0mi');
    expect(metersLabel(84, dec, false)).toBe('84\u00A0m');
  });
});

describe('scrolling, not watching', () => {
  const t0 = at(14, 0).getTime();
  const min = (m: number) => t0 + m * 60_000;

  /** Samples every 3 minutes, `perSample` meters each; returns the minute the pause is due. */
  function walk(perSample: (i: number) => number | null, limit = 60): number | null {
    let run: ScrollRun = startRun(t0, 0);
    let meters = 0;
    for (let m = 3; m <= limit; m += 3) {
      const d = perSample(m);
      if (d !== null) meters += d;
      const out = sampleRun(run, min(m), d === null ? null : meters, S);
      run = out.run;
      if (out.due) return m;
    }
    return null;
  }

  it('counts about one Short a minute as scrolling, a resting thumb not', () => {
    expect(isScrolling(0.45, 3)).toBe(true);
    expect(isScrolling(0.1, 3)).toBe(false);
    expect(isScrolling(0, 3)).toBe(false);
  });

  it('pauses after 15 minutes of real scrolling', () => {
    expect(walk(() => 2)).toBe(15);
  });

  it('never pauses an hour of video or podcast', () => {
    expect(walk(() => 0)).toBeNull();
    expect(walk((m) => (m % 15 === 0 ? 0.2 : 0))).toBeNull();
  });

  it('counts the scrolling from when it started, not from opening the app', () => {
    // 20 minutes of a video, then Shorts: 15 minutes of Shorts after that.
    expect(walk((m) => (m <= 21 ? 0 : 2))).toBe(36);
  });

  it('a quiet stretch breaks the run', () => {
    expect(walk((m) => (m === 9 ? 0 : 2))).toBe(24);
  });

  it('keeps counting across midnight, when the meter starts from zero', () => {
    const run = { ...startRun(t0, 0), sampleMeters: 40 };
    expect(sampleRun(run, min(3), 1.5, S).run.since).toBe(t0);
  });

  it('without the meter, every minute counts (as before)', () => {
    expect(walk(() => null)).toBe(15);
  });

  it('after "5 more minutes" the next pause needs scrolling too', () => {
    const run = continueRun(sampleRun(startRun(t0, 0), min(15), 30, S).run, min(15), 30);
    expect(sampleRun(run, min(18), 32, S).due).toBe(false);
    expect(sampleRun(sampleRun(run, min(18), 32, S).run, min(20), 34, S).due).toBe(true);
    const quiet = sampleRun(run, min(18), 30, S).run;
    expect(quiet.since).toBeNull();
    expect(sampleRun(quiet, min(20), 30.05, S).due).toBe(false);
  });

  it('samples every 3 minutes with the meter, straight to the limit without', () => {
    const run = startRun(t0, 0);
    expect(nextSampleAt(run, t0, S, true)).toBe(min(3));
    expect(nextSampleAt(run, t0, S, false)).toBe(min(15));
    expect(nextSampleAt({ ...run, sampleAt: min(14) }, min(14), S, true)).toBe(min(15));
    expect(nextSampleAt({ ...run, since: null }, min(14), S, false)).toBe(min(17));
  });
});
