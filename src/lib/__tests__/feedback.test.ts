import { REVIEW_GAP_MS, shareUrl, shouldRequestReviewAfterWeek } from '../feedback';

describe('shareUrl', () => {
  it('points at Google Play, else at the website, and at nothing while there is neither', () => {
    expect(shareUrl('https://play.example/app', 'https://turtle.example')).toBe('https://play.example/app');
    expect(shareUrl('', 'https://turtle.example')).toBe('https://turtle.example/?src=share');
    expect(shareUrl('', '')).toBe('');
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
