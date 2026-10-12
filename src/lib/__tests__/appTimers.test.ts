import {
  stepTimer,
  suggestedTimer,
  timeBackFromTimers,
  timersFor,
  timersTotal,
  sameTimers,
  syncTimers,
  TIMER_MAX_MIN,
  TIMER_MIN_MIN,
  TIMER_WITHOUT_DATA_MIN,
} from '../appTimers';

const IG = 'com.instagram.android';
const TT = 'com.zhiliaoapp.musically';
const YT = 'com.google.android.youtube';
const usual = { [IG]: 45, [TT]: 27, [YT]: 18 };

describe('suggestedTimer', () => {
  it('suggests about 30% under the usual, to the nearest 5', () => {
    expect(suggestedTimer(45)).toBe(30);
    expect(suggestedTimer(27)).toBe(20);
    expect(suggestedTimer(18)).toBe(15);
    expect(suggestedTimer(14)).toBe(10);
  });

  it('keeps to the bounds, and has a default without data', () => {
    expect(suggestedTimer(4)).toBe(TIMER_MIN_MIN);
    expect(suggestedTimer(900)).toBe(TIMER_MAX_MIN);
    expect(suggestedTimer(0)).toBe(TIMER_WITHOUT_DATA_MIN);
  });
});

describe('stepTimer', () => {
  it('moves 5 minutes at a time, within the bounds', () => {
    expect(stepTimer(30, 1)).toBe(35);
    expect(stepTimer(30, -1)).toBe(25);
    expect(stepTimer(TIMER_MIN_MIN, -1)).toBe(TIMER_MIN_MIN);
    expect(stepTimer(TIMER_MAX_MIN, 1)).toBe(TIMER_MAX_MIN);
    expect(stepTimer(27, 1)).toBe(30);
  });
});

describe('timersFor and timersTotal', () => {
  it('suggests timers but keeps the ones already set', () => {
    const t = timersFor([IG, TT, YT], usual, { [TT]: 15 });
    expect(t).toEqual({ [IG]: 30, [TT]: 15, [YT]: 15 });
    expect(timersTotal(t)).toBe(60);
  });
});

describe('timeBackFromTimers', () => {
  it('adds up what each timer gives back: the GM1 example', () => {
    const r = timeBackFromTimers({ [IG]: 30, [TT]: 15, [YT]: 15 }, usual, 24);
    expect(r.perApp).toEqual({ [IG]: 15, [TT]: 12, [YT]: 3 });
    expect(r.daily).toBe(30);
    expect(r.weekly).toBe(210);
    expect(r.yearlyHours).toBe(183);
    // 0.5 h a day × (80 − 24) ÷ 16
    expect(r.yearsBy80).toBeCloseTo(1.75);
    expect(r.usualDaily).toBe(90);
    expect(r.measured).toBe(true);
  });

  it('never counts a timer above the usual as time lost', () => {
    const r = timeBackFromTimers({ [IG]: 60 }, usual, 24);
    expect(r.perApp[IG]).toBe(0);
    expect(r.daily).toBe(0);
  });

  it('promises nothing without a measured usual', () => {
    const r = timeBackFromTimers({ [IG]: 30 }, {}, 24);
    expect(r.measured).toBe(false);
    expect(r.weekly).toBe(0);
  });
});

describe('syncTimers', () => {
  it('adds a newly chosen app, drops one no longer chosen, keeps the rest', () => {
    const before = { [IG]: 25, [TT]: 15 };
    const after = syncTimers([IG, YT], usual, before);
    expect(after).toEqual({ [IG]: 25, [YT]: 15 });
    expect(sameTimers(after, before)).toBe(false);
    expect(sameTimers(syncTimers([IG, TT], usual, before), before)).toBe(true);
  });
});
