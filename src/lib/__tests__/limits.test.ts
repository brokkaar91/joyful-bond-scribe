import { earliest, limitEndsAt } from '../limits';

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
