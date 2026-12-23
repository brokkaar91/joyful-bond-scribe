import { REVIEW_GAP_MS, shareUrl, shouldRequestReviewAfterWeek } from '../feedback';

const SHARE_URL = 'https://getscreenlimit.com/?src=share';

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
