import {
  INVITE_MAX,
  codeFromReferrer,
  isAnonymousAppUser,
  nextTier,
  readyToCount,
  tierState,
  withActiveDay,
} from '../invites';

describe('invite ladder', () => {
  it('unlocks at 3, 5 and 10 friends', () => {
    expect(INVITE_MAX).toBe(10);
    expect(nextTier(0)).toEqual({ friends: 3, reward: 'month', toGo: 3 });
    expect(nextTier(3)).toEqual({ friends: 5, reward: 'year', toGo: 2 });
    expect(nextTier(9)).toEqual({ friends: 10, reward: 'life', toGo: 1 });
    expect(nextTier(10)).toBeNull();
  });

  it('marks each reward as unlocked, next or later', () => {
    expect(tierState(3, 2)).toBe('next');
    expect(tierState(5, 2)).toBe('later');
    expect(tierState(3, 4)).toBe('done');
    expect(tierState(5, 4)).toBe('next');
    expect(tierState(10, 12)).toBe('done');
  });
});

describe('invited friends', () => {
  const code = 'AbCdEfGhIjKlMnOpQrStUv';

  it('read the code from the install referrer', () => {
    expect(codeFromReferrer(`ref=${code}`)).toBe(code);
    expect(codeFromReferrer(`utm_source=google-play&ref=${code}`)).toBe(code);
    expect(codeFromReferrer('utm_source=google-play&utm_medium=organic')).toBeNull();
    expect(codeFromReferrer('ref=short')).toBeNull();
    expect(codeFromReferrer(null)).toBeNull();
  });

  it('only work with anonymous app users', () => {
    expect(isAnonymousAppUser('$RCAnonymousID:0123456789abcdef0123456789abcdef')).toBe(true);
    expect(isAnonymousAppUser('someone@example.com')).toBe(false);
    expect(isAnonymousAppUser(null)).toBe(false);
  });

  it('count after setting up and three days of use', () => {
    const days = withActiveDay(withActiveDay(withActiveDay([], '2026-10-01'), '2026-10-01'), '2026-10-02');
    expect(days).toEqual(['2026-10-01', '2026-10-02']);
    const base = { invitedBy: code, counted: false, setUp: true, activeDays: days };
    expect(readyToCount(base)).toBe(false);
    const three = withActiveDay(days, '2026-10-04');
    expect(readyToCount({ ...base, activeDays: three })).toBe(true);
    expect(readyToCount({ ...base, activeDays: three, setUp: false })).toBe(false);
    expect(readyToCount({ ...base, activeDays: three, counted: true })).toBe(false);
    expect(readyToCount({ ...base, activeDays: three, invitedBy: null })).toBe(false);
  });
});
