import {
  challengeDaysToRead,
  CHALLENGE_DAYS,
  CHALLENGE_UNLOCKS,
  challengeDay,
  challengeMoments,
  challengeResult,
  isChallengeOver,
  shownDay,
  startChallenge,
  unlockForDay,
} from '../challenge';

// Wednesday 23 September 2026, 21:30 — onboarding finished in the evening.
const START = new Date(2026, 8, 23, 21, 30);
const DAY = 24 * 60 * 60 * 1000;

const base = () => startChallenge({ now: START, packages: ['insta', 'tiktok', 'insta'], baselineDaily: 100 });

const day = (key: string, insta: number, tiktok = 0, other = 0) => ({
  key,
  perPackage: { insta, tiktok, other },
  total: insta + tiktok + other,
});

describe('startChallenge', () => {
  it('runs a week, however long the free trial next to it is', () => {
    expect(base().endsAt - START.getTime()).toBe(CHALLENGE_DAYS * DAY);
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

  it('is over on day 7', () => {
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
  it('checks in on day 1 and 3 and shows the result on day 7, never anything about paying', () => {
    const moments = challengeMoments(base(), START);
    expect(moments.map((m) => m.id)).toEqual(['day1', 'day3', 'result']);
    expect(moments.map((m) => m.title + m.body).join()).not.toMatch(/€|Google Play|trial/);
  });

  it('skips moments in the past', () => {
    expect(challengeMoments(base(), new Date(2026, 8, 27)).map((m) => m.id)).toEqual(['result']);
  });
});

describe('challengeDaysToRead', () => {
  it('reads far enough back to see the whole week, also long after it', () => {
    expect(challengeDaysToRead(base(), START)).toBe(CHALLENGE_DAYS + 1);
    expect(challengeDaysToRead(base(), new Date(START.getTime() + 20 * DAY))).toBe(20);
    expect(challengeDaysToRead(base(), new Date(START.getTime() + 200 * DAY))).toBe(60);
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
