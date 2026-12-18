import { earliest, limitEndsAt } from '../limits';
import { DEFAULT_DOOMSCROLL, openChoices, scrollLimitNow } from '../doomscroll';

const T0 = new Date(2026, 11, 18, 14, 0).getTime();

describe('limitEndsAt', () => {
  it('ends after the minutes that are left', () => {
    expect(limitEndsAt(T0, 20, 30)).toBe(T0 + 10 * 60_000);
  });
  it('is null without a limit', () => {
    expect(limitEndsAt(T0, 20, 0)).toBeNull();
  });
  it('is null when the limit was already used up on opening', () => {
    expect(limitEndsAt(T0, 30, 30)).toBeNull();
    expect(limitEndsAt(T0, 45, 30)).toBeNull();
  });
});

describe('earliest', () => {
  it('picks the first time and skips the missing ones', () => {
    expect(earliest(null, T0 + 5, undefined, T0 + 2)).toBe(T0 + 2);
    expect(earliest(null, undefined)).toBeNull();
    expect(earliest(Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe('openChoices', () => {
  const base = [5, 10, 15] as const;
  it('keeps every choice without a Scroll limit', () => {
    expect(openChoices(base, null)).toEqual([5, 10, 15]);
  });
  it('never goes past the Scroll limit', () => {
    expect(openChoices(base, 15)).toEqual([5, 10, 15]);
    expect(openChoices(base, 10)).toEqual([5, 10]);
    expect(openChoices(base, 20)).toEqual([5, 10, 15]);
  });
  it('offers only standard choices, never an odd one', () => {
    expect(openChoices(base, 5)).toEqual([5]);
    expect(openChoices(base, 12)).toEqual([5, 10]);
  });
});

describe('scrollLimitNow', () => {
  it('uses the evening limit in the evening', () => {
    expect(scrollLimitNow(new Date(2026, 11, 18, 14, 0), DEFAULT_DOOMSCROLL)).toBe(15);
    expect(scrollLimitNow(new Date(2026, 11, 18, 23, 30), DEFAULT_DOOMSCROLL)).toBe(10);
  });
});
