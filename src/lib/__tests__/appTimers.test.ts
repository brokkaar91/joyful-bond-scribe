import {
  limitFor,
  limitedApps,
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
  timersOf,
  strictLimitOf,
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

describe('no limit for one app', () => {
  const timers = { ig: 30, wa: 0 };

  it('leaves that app out of the total', () => {
    expect([...limitedApps(['ig', 'wa'], timers)]).toEqual(['ig']);
    expect(timersTotal(timers)).toBe(30);
  });

  it('holds each app to its own minutes, and an app without a limit to nothing', () => {
    expect(limitFor('ig', timers, 30)).toEqual({ scope: 'app', min: 30 });
    expect(limitFor('wa', timers, 30)).toBeNull();
  });

  it('still works for one total from before limits per app existed', () => {
    expect([...limitedApps(['ig', 'wa'], {})]).toEqual(['ig', 'wa']);
    expect(limitFor('ig', {}, 60)).toEqual({ scope: 'all', min: 60 });
    expect(limitFor('ig', {}, 0)).toBeNull();
  });

  it('promises no time back for it', () => {
    const back = timeBackFromTimers(timers, { ig: 60, wa: 45 }, 22);
    expect(back.daily).toBe(30);
    expect(back.usualDaily).toBe(60);
    expect(back.perApp).toEqual({ ig: 30 });
  });

  it('stays without a limit when other apps are chosen or dropped', () => {
    expect(timersFor(['ig', 'wa', 'tt'], { tt: 50 }, timers)).toEqual({ ig: 30, wa: 0, tt: 35 });
  });
});

describe('only the apps that count', () => {
  it('leaves the timers of resting apps out', () => {
    expect(timersOf({ a: 30, b: 45 }, new Set(['a', 'c']))).toEqual({ a: 30 });
  });

  it('counts only the free app for "an hour over my limit", and a raise from tomorrow', () => {
    const timers = { a: 30, b: 45 };
    expect(strictLimitOf(timers, new Set(['a']), 75, 75)).toBe(30);
    // Raised by 15 today: the old limit still holds.
    expect(strictLimitOf({ a: 45, b: 45 }, new Set(['a']), 90, 75)).toBe(30);
    // One total for all apps, from before App limits.
    expect(strictLimitOf({}, new Set(['a']), 60, 60)).toBe(60);
  });
});
