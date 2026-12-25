import type { DeepPauseSchedule } from '../deepPause';
import type { HardBlockRule } from '../hardBlock';
import { firstStop, limitStopAt, nextBlockAt } from '../nextStop';

const IG = 'com.instagram.android';
/** Monday 14 December 2026. */
const at = (h: number, m = 0, day = 14) => new Date(2026, 11, day, h, m);

const schedule = (over: Partial<DeepPauseSchedule> = {}): DeepPauseSchedule => ({
  id: 's', label: 'Work', days: [1, 2, 3, 4, 5], fromHour: 9, toHour: 17, packages: [IG], unbreakable: false, enabled: true, ...over,
});
const rule = (over: Partial<HardBlockRule> = {}): HardBlockRule => ({
  id: 'r', trigger: 'after-23', packages: [IG], firmness: 'until-rule-ends', enabled: true, fromHour: 23, toHour: 7, effectiveFrom: 0, ...over,
});
const base = { packageName: IG, now: at(8, 30), schedules: [], rules: [], windowUntil: null, usedMin: 0, strictBudgetMin: 0 };

describe('nextBlockAt', () => {
  it('is null when nothing is coming', () => {
    expect(nextBlockAt(base)).toBeNull();
  });

  it('finds the start of the next block for this app, and not one that runs already', () => {
    expect(nextBlockAt({ ...base, schedules: [schedule()] })).toBe(at(9).getTime());
    expect(nextBlockAt({ ...base, now: at(10), schedules: [schedule()] })).toBeNull();
    expect(nextBlockAt({ ...base, schedules: [schedule({ packages: ['com.other'] })] })).toBeNull();
    expect(nextBlockAt({ ...base, schedules: [schedule({ enabled: false })] })).toBeNull();
  });

  it('takes the first of several', () => {
    const early = schedule({ id: 'b', fromHour: 8.75, toHour: 9 });
    expect(nextBlockAt({ ...base, schedules: [schedule(), early] })).toBe(at(8, 45).getTime());
  });

  it('knows when the ten minutes inside a block are up', () => {
    const until = at(10, 12).getTime();
    expect(nextBlockAt({ ...base, now: at(10, 5), schedules: [schedule()], windowUntil: until })).toBe(until);
    expect(nextBlockAt({ ...base, now: at(10, 15), schedules: [schedule()], windowUntil: until })).toBeNull();
  });

  it('knows when a strict night rule starts, today or tomorrow', () => {
    expect(nextBlockAt({ ...base, now: at(22, 40), rules: [rule()] })).toBe(at(23).getTime());
    expect(nextBlockAt({ ...base, now: at(23, 40), rules: [rule()] })).toBeNull();
    expect(nextBlockAt({ ...base, now: at(12), rules: [rule({ fromHour: 11, toHour: 11.5 })] })).toBe(at(11, 0, 15).getTime());
  });

  it('counts down to an hour over the limit', () => {
    const over = rule({ trigger: 'over-budget-1h' });
    expect(nextBlockAt({ ...base, rules: [over], usedMin: 100, strictBudgetMin: 60 })).toBe(at(8, 50).getTime());
    expect(nextBlockAt({ ...base, rules: [over], usedMin: 125, strictBudgetMin: 60 })).toBeNull();
    expect(nextBlockAt({ ...base, rules: [over], usedMin: 100, strictBudgetMin: 0 })).toBeNull();
  });

  it('still holds to a rule that was made lighter today', () => {
    const loosened = rule({ enabled: false, effectiveFrom: at(0, 0, 15).getTime(), previous: [rule()] });
    expect(nextBlockAt({ ...base, now: at(22, 40), rules: [loosened] })).toBe(at(23).getTime());
  });
});

describe('firstStop', () => {
  it('takes the earliest, and a block before a limit when they fall together', () => {
    expect(firstStop(null, null)).toBeNull();
    expect(firstStop(10, 20)).toEqual({ at: 10, why: 'block' });
    expect(firstStop(20, 10)).toEqual({ at: 10, why: 'limit' });
    expect(firstStop(10, 10)).toEqual({ at: 10, why: 'block' });
    expect(firstStop(null, 5)).toEqual({ at: 5, why: 'limit' });
  });
});

describe('limitStopAt', () => {
  it('is the moment the limit runs out, but never right after a pause', () => {
    expect(limitStopAt(100, 0, null)).toBe(100);
    expect(limitStopAt(100, 300, null)).toBe(300);
    expect(limitStopAt(400, 300, { at: 350, why: 'limit' })).toBe(400);
  });

  it('keeps a limit that ran out while it was waiting', () => {
    expect(limitStopAt(null, 300, { at: 300, why: 'limit' })).toBe(300);
    expect(limitStopAt(null, 300, { at: 300, why: 'block' })).toBeNull();
    expect(limitStopAt(null, 300, null)).toBeNull();
  });
});
