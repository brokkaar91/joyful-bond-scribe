import { REVIEW_GAP_MS, challengeShareText, shareUrl, shouldRequestReview, shouldRequestReviewAfterWeek } from '../feedback';

const SHARE_URL = 'https://getscreenlimit.com/?src=share';

const good = { daysMeasured: 7, minutesBack: 252, daysUnder: 5, averageDaily: 80 };

describe('shouldRequestReview', () => {
  it('asks after a week that went well, when never asked', () => {
    expect(shouldRequestReview({ result: good, lastAskedAt: null, now: 1e12 })).toBe(true);
  });

  it('does not ask after a thin or a hard week', () => {
    expect(shouldRequestReview({ result: { ...good, daysMeasured: 3 }, lastAskedAt: null, now: 1e12 })).toBe(false);
    expect(shouldRequestReview({ result: { ...good, minutesBack: 10 }, lastAskedAt: null, now: 1e12 })).toBe(false);
    expect(shouldRequestReview({ result: { ...good, daysUnder: 3, daysMeasured: 7 }, lastAskedAt: null, now: 1e12 })).toBe(false);
  });

  it('asks at most once every six months', () => {
    const now = 1e12;
    expect(shouldRequestReview({ result: good, lastAskedAt: now - REVIEW_GAP_MS + 1, now })).toBe(false);
    expect(shouldRequestReview({ result: good, lastAskedAt: now - REVIEW_GAP_MS, now })).toBe(true);
  });
});

describe('challengeShareText', () => {
  it('shares totals only, with the link', () => {
    const text = challengeShareText(good, true);
    expect(text).toBe(`I won back 4h 12m this week with ScreenLimit. 5 of 7 days under my usual screen time. ${SHARE_URL}`);
  });

  it('talks about "so far" while the week runs, and skips days when none are measured', () => {
    const text = challengeShareText({ daysMeasured: 0, minutesBack: 0, daysUnder: 0, averageDaily: 0 }, false);
    expect(text).toBe(`0m won back so far in my 7-day ScreenLimit challenge. ${SHARE_URL}`);
  });
});

describe('shareUrl', () => {
  it('points at the website, marked as a share', () => {
    expect(shareUrl()).toBe(SHARE_URL);
  });
});

describe('shouldRequestReviewAfterWeek', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const now = 1e12;

  it('asks once a week has passed since starting', () => {
    expect(shouldRequestReviewAfterWeek({ startedAt: now - 6 * DAY, lastAskedAt: null, now })).toBe(false);
    expect(shouldRequestReviewAfterWeek({ startedAt: now - 7 * DAY, lastAskedAt: null, now })).toBe(true);
  });

  it('does not ask again within six months, or without a start date', () => {
    expect(shouldRequestReviewAfterWeek({ startedAt: now - 30 * DAY, lastAskedAt: now - DAY, now })).toBe(false);
    expect(shouldRequestReviewAfterWeek({ startedAt: now - 300 * DAY, lastAskedAt: now - REVIEW_GAP_MS, now })).toBe(true);
    expect(shouldRequestReviewAfterWeek({ startedAt: null, lastAskedAt: null, now })).toBe(false);
  });
});
