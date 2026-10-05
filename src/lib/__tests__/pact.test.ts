import { setLanguage } from '../../i18n';
import {
  defaultPact,
  inPactWindow,
  isLighter,
  judgeDay,
  pactDayOf,
  pactPieces,
  pactPromise,
  pactSchedule,
  pactSentence,
  pactTimers,
  pactWeek,
  type Pact,
} from '../pact';

const IG = 'com.instagram.android';
const TT = 'com.zhiliaoapp.musically';
const YT = 'com.google.android.youtube';
const NOW = new Date(2026, 9, 5, 12).getTime();

const pact = (over: Partial<Pact> = {}): Pact => ({
  apps: [IG, TT],
  dailyLimitMin: 60,
  closedFrom: 23,
  closedUntil: 7,
  reason: 'sleep',
  signedAt: NOW,
  ...over,
});

afterEach(() => setLanguage('en'));

describe('the sentence', () => {
  it('reads as one sentence with the four parts marked', () => {
    expect(pactSentence(pact(), ['Instagram', 'TikTok'])).toBe(
      'From today, I keep Instagram and TikTok under 1 hour a day, and they stay closed after 23:00, so I can sleep better.',
    );
    expect(pactPieces(pact(), ['Instagram', 'TikTok']).filter((p) => p.part).map((p) => p.part)).toEqual(['apps', 'limit', 'time', 'reason']);
  });

  it('leaves out the evening part when there is none, and lists apps naturally', () => {
    expect(pactSentence(pact({ closedFrom: null, dailyLimitMin: 90, reason: 'focus' }), ['Instagram', 'TikTok', 'YouTube'])).toBe(
      'From today, I keep Instagram, TikTok and YouTube under 1 h 30 min a day, so I can focus on what matters.',
    );
    expect(pactSentence(pact({ dailyLimitMin: 45 }), ['A', 'B', 'C', 'D'])).toContain('A, B and 2 more under 45 minutes');
  });

  it('follows the language, with Dutch word order', () => {
    setLanguage('nl');
    expect(pactSentence(pact(), ['Instagram', 'TikTok'])).toBe(
      'Vanaf vandaag houd ik Instagram en TikTok onder 1 uur per dag, en blijven ze dicht na 23:00, zodat ik beter slaap.',
    );
    expect(pactPromise(pact())).toBe('Dicht na 23:00, zodat ik beter slaap.');
  });

  it('has a short promise for the pause', () => {
    expect(pactPromise(pact())).toBe('Closed after 23:00, so I can sleep better.');
    expect(pactPromise(pact({ closedFrom: null }))).toBe('Under 1 hour a day, so I can sleep better.');
  });
});

describe('what the pact sets up', () => {
  it('starts from about two thirds of what you use now', () => {
    expect(defaultPact([IG, TT], { [IG]: 60, [TT]: 30 }, NOW).dailyLimitMin).toBe(60);
    expect(defaultPact([IG], {}, NOW).dailyLimitMin).toBe(60);
  });

  it('shares the limit out over the apps by use, never over the limit', () => {
    const t = pactTimers(pact(), { [IG]: 60, [TT]: 30 });
    expect(t).toEqual({ [IG]: 40, [TT]: 20 });
    const small = pactTimers(pact({ apps: [IG, TT, YT], dailyLimitMin: 15 }), { [IG]: 100, [TT]: 1, [YT]: 1 });
    expect(Object.values(small).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(15);
    expect(Math.min(...Object.values(small))).toBeGreaterThanOrEqual(5);
  });

  it('makes an every-day evening block, or none', () => {
    expect(pactSchedule(pact())).toMatchObject({ id: 'pact', fromHour: 23, toHour: 7, packages: [IG, TT], unbreakable: false, enabled: true });
    expect(pactSchedule(pact())!.days).toHaveLength(7);
    expect(pactSchedule(pact({ closedFrom: null }))).toBeNull();
  });
});

describe('judging a day', () => {
  it('keeps the day when every part held, bends it when one did not', () => {
    const p = pact();
    expect(judgeDay(p, { key: 'd', minutes: 52, openedLate: 0 }, true)).toEqual({ limitKept: true, closedKept: true, state: 'kept' });
    expect(judgeDay(p, { key: 'd', minutes: 52, openedLate: 1 }, true).state).toBe('bent');
    expect(judgeDay(p, { key: 'd', minutes: 75, openedLate: 0 }, true).state).toBe('bent');
  });

  it('leaves today open until it is over, unless it already bent', () => {
    const p = pact();
    expect(judgeDay(p, { key: 'd', minutes: 20, openedLate: 0 }, false).state).toBe('open');
    expect(judgeDay(p, { key: 'd', minutes: 90, openedLate: 0 }, false).state).toBe('bent');
    expect(judgeDay(p, { key: 'd', minutes: null, openedLate: 0 }, true).state).toBe('open');
  });

  it('counts a late opening against the evening it belongs to', () => {
    const p = pact();
    expect(inPactWindow(p, new Date(2026, 9, 5, 23, 30))).toBe(true);
    expect(inPactWindow(p, new Date(2026, 9, 6, 6, 59))).toBe(true);
    expect(inPactWindow(p, new Date(2026, 9, 6, 7, 0))).toBe(false);
    expect(pactDayOf(new Date(2026, 9, 6, 1, 0), p)).toBe('2026-10-05');
    expect(pactDayOf(new Date(2026, 9, 5, 23, 30), p)).toBe('2026-10-05');
    expect(pactDayOf(new Date(2026, 9, 5, 15, 0), p)).toBe('2026-10-05');
    const midnight = pact({ closedFrom: 0 });
    expect(pactDayOf(new Date(2026, 9, 6, 1, 0), midnight)).toBe('2026-10-05');
  });

  it('shows the last seven days, marking the ones before the pact', () => {
    const week = pactWeek(pact({ signedAt: new Date(2026, 9, 3, 20).getTime() }), new Date(NOW));
    expect(week).toHaveLength(7);
    expect(week[6]!.today).toBe(true);
    expect(week.map((d) => d.signed)).toEqual([false, false, false, false, true, true, true]);
  });
});

describe('lighter or firmer', () => {
  it('a lighter pact asks less: more minutes, later or no evening, fewer apps', () => {
    const p = pact();
    expect(isLighter(p, pact({ dailyLimitMin: 75 }))).toBe(true);
    expect(isLighter(p, pact({ closedFrom: 0 }))).toBe(true);
    expect(isLighter(p, pact({ closedFrom: null }))).toBe(true);
    expect(isLighter(p, pact({ apps: [IG] }))).toBe(true);
  });

  it('a firmer or equal pact is not lighter', () => {
    const p = pact();
    expect(isLighter(p, pact({ dailyLimitMin: 45 }))).toBe(false);
    expect(isLighter(p, pact({ closedFrom: 22 }))).toBe(false);
    expect(isLighter(p, pact({ apps: [IG, TT, YT] }))).toBe(false);
    expect(isLighter(p, pact({ reason: 'calm' }))).toBe(false);
  });
});
