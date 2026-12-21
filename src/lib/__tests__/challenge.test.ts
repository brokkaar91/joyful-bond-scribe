import {
  challengeDaysToRead,
  CHALLENGE_DAYS,
  CHALLENGE_UNLOCKS,
  TRIAL_REMINDER_MS,
  challengeDay,
  challengeMoments,
  challengeResult,
  diamondState,
  isChallengeOver,
  shownDay,
  startChallenge,
  unlockForDay,
} from '../challenge';

// Wednesday 23 September 2026, 21:30 — onboarding finished in the evening.
const START = new Date(2026, 8, 23, 21, 30);
const DAY = 24 * 60 * 60 * 1000;

const base = (trialEndsAt: number | null = null) =>
  startChallenge({
    now: START,
    packages: ['insta', 'tiktok', 'insta'],
    baselineDaily: 100,
    trialEndsAt,
  });

const day = (key: string, insta: number, tiktok = 0, other = 0) => ({
  key,
  perPackage: { insta, tiktok, other },
  total: insta + tiktok + other,
});

describe('startChallenge', () => {
  it('runs a week, or exactly as long as the store trial', () => {
    expect(base().endsAt - START.getTime()).toBe(CHALLENGE_DAYS * DAY);
    expect(base().withTrial).toBe(false);
    const trial = base(START.getTime() + 7 * DAY + 5_000);
    expect(trial.endsAt).toBe(START.getTime() + 7 * DAY + 5_000);
    expect(trial.withTrial).toBe(true);
  });

  it('counts each app once', () => {
    expect(base().packages).toEqual(['insta', 'tiktok']);
  });
});

describe('challengeDay', () => {
  it('counts calendar days from the start day', () => {
    const c = base();
    expect(challengeDay(c, START)).toBe(0);
    expect(challengeDay(c, new Date(2026, 8, 24, 0, 5))).toBe(1);
    expect(challengeDay(c, new Date(2026, 8, 30, 12))).toBe(7);
    expect(challengeDay(c, new Date(2026, 9, 20))).toBe(7);
  });

  it('reaches day 7 across the spring daylight-saving change (a 23-hour day)', () => {
    const march = startChallenge({ now: new Date(2026, 2, 26, 21, 30), packages: ['insta'], baselineDaily: 100 });
    expect(challengeDay(march, new Date(2026, 3, 2, 0, 30))).toBe(7);
    expect(isChallengeOver(march, new Date(2026, 3, 2, 0, 30))).toBe(true);
    // The week ends at the same wall-clock time it started.
    expect(new Date(march.endsAt).getHours()).toBe(21);
  });

  it('is over on day 7 or when the trial ends', () => {
    const c = base();
    expect(isChallengeOver(c, new Date(2026, 8, 29, 23))).toBe(false);
    expect(isChallengeOver(c, new Date(2026, 8, 30, 8))).toBe(true);
  });
});

describe('challengeResult', () => {
  it('counts complete days after the start day, against the week before', () => {
    const c = base();
    const r = challengeResult(c, [
      day('2026-09-23', 10), // start day: partial, not counted
      day('2026-09-24', 60, 10), // 30 under
      day('2026-09-25', 80, 40, 500), // 20 over; other apps do not count
      day('2026-09-26', 50), // 50 under
    ]);
    expect(r.daysMeasured).toBe(3);
    expect(r.minutesBack).toBe(60);
    expect(r.daysUnder).toBe(2);
    expect(r.averageDaily).toBe(80);
  });

  it('never shows a week over the "before" as negative time back', () => {
    const r = challengeResult(base(), [day('2026-09-24', 300)]);
    expect(r.minutesBack).toBe(0);
    expect(r.daysUnder).toBe(0);
  });

  it('does not count a day without any phone use as time won back', () => {
    const r = challengeResult(base(), [day('2026-09-24', 0), day('2026-09-25', 60)]);
    expect(r.daysMeasured).toBe(1);
    expect(r.minutesBack).toBe(40);
  });

  it('stops counting after day 7 and says nothing without data', () => {
    expect(challengeResult(base(), [day('2026-10-01', 0)]).daysMeasured).toBe(0);
    expect(challengeResult(base(), []).averageDaily).toBe(0);
  });
});

describe('challengeMoments', () => {
  it('reminds two days before a trial ends, with the price and the day', () => {
    const c = base(START.getTime() + 7 * DAY);
    const moments = challengeMoments(c, START, '€39.99');
    expect(moments.map((m) => m.id)).toEqual(['day1', 'day3', 'reminder', 'result']);
    const reminder = moments.find((m) => m.id === 'reminder')!;
    expect(reminder.at.getTime()).toBe(c.endsAt - TRIAL_REMINDER_MS);
    expect(reminder.body).toContain('€39.99 a year');
    expect(reminder.body).toContain('Wednesday');
    expect(reminder.body).toContain('Cancel in Google Play');
  });

  it('gives the result before a late-evening trial turns into a payment', () => {
    const c = base(START.getTime() + 7 * DAY);
    const result = challengeMoments(c, START, '€39.99').find((m) => m.id === 'result')!;
    expect(result.at.getTime()).toBeLessThan(c.endsAt);
  });

  it('has no payment reminder without a trial, and skips moments in the past', () => {
    const c = base();
    expect(challengeMoments(c, START, '€39.99').some((m) => m.id === 'reminder')).toBe(false);
    const later = challengeMoments(c, new Date(2026, 8, 27), '€39.99');
    expect(later.map((m) => m.id)).toEqual(['result']);
  });
});

describe('challengeDaysToRead', () => {
  it('reads far enough back to see the whole week, also long after it', () => {
    expect(challengeDaysToRead(base(), START)).toBe(CHALLENGE_DAYS + 1);
    expect(challengeDaysToRead(base(), new Date(START.getTime() + 20 * DAY))).toBe(20);
    expect(challengeDaysToRead(base(), new Date(START.getTime() + 200 * DAY))).toBe(60);
  });
});

describe('diamondState (PD3)', () => {
  it('invites to try on the free version', () => {
    expect(diamondState(false, null, START)).toEqual({ kind: 'try' });
  });

  it('speaks for Premium during the trial, with the day of the challenge', () => {
    const trial = base(START.getTime() + 7 * DAY);
    expect(diamondState(true, trial, START)).toEqual({ kind: 'trial', day: 1 });
    expect(diamondState(true, trial, new Date(START.getTime() + 3 * DAY))).toEqual({ kind: 'trial', day: 4 });
  });

  it('does not call it a free trial for someone who bought Premium, or on the free version', () => {
    expect(diamondState(true, base(), START)).toEqual({ kind: 'premium' });
    expect(diamondState(false, base(), START)).toEqual({ kind: 'try' });
  });

  it('is plain Premium once paid, and back to "try" when a challenge ended without buying', () => {
    const after = new Date(START.getTime() + (CHALLENGE_DAYS + 1) * DAY);
    expect(diamondState(true, base(), after)).toEqual({ kind: 'premium' });
    expect(diamondState(false, base(), after)).toEqual({ kind: 'try' });
  });
});

describe('seven unlocks', () => {
  const start = new Date(2026, 9, 3, 20, 0);
  const c = startChallenge({ now: start, packages: ['a'], baselineDaily: 60 });

  it('counts the start day as day 1', () => {
    expect(shownDay(c, start)).toBe(1);
    expect(shownDay(c, new Date(2026, 9, 4, 9, 0))).toBe(2);
    expect(shownDay(c, new Date(2026, 9, 9, 9, 0))).toBe(7);
  });

  it('puts one feature forward a day, and the report on day 7', () => {
    expect(unlockForDay(1)).toBe('strict');
    expect(unlockForDay(3)).toBe('websites');
    expect(unlockForDay(6)).toBe('focus');
    expect(unlockForDay(7)).toBe('report');
    expect(unlockForDay(0)).toBe('strict');
    expect(new Set(CHALLENGE_UNLOCKS).size).toBe(6);
  });
});
