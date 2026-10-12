import { FEED_BLOCK_REPEAT_MS, FEED_END_WINDOW_MS, feedEndedAfterGrace, filteredPackages, shouldBlockFeed, skipWeek } from '../feedFilter';

const IG = 'com.instagram.android';
const NOW = 1_800_000_000_000;

function params(over: Partial<Parameters<typeof shouldBlockFeed>[0]> = {}) {
  return {
    enabled: { [`${IG}:reels`]: true },
    packageName: IG,
    view: 'reels',
    graceUntil: null,
    lastShownAt: null,
    busy: false,
    now: NOW,
    ...over,
  };
}

describe('filteredPackages', () => {
  it('lists only packages with a surface switched on', () => {
    expect(
      filteredPackages({
        [`${IG}:reels`]: true,
        [`${IG}:explore`]: false,
        'com.google.android.youtube:shorts': false,
        'com.zhiliaoapp.musically:for-you': true,
      }).sort(),
    ).toEqual([IG, 'com.zhiliaoapp.musically'].sort());
  });

  it('is empty when nothing is switched on, so no screen is read', () => {
    expect(filteredPackages({})).toEqual([]);
    expect(filteredPackages({ [`${IG}:reels`]: false })).toEqual([]);
  });
});

describe('shouldBlockFeed', () => {
  it('blocks a surface the user switched on', () => {
    expect(shouldBlockFeed(params())).toBe(true);
  });

  it('leaves surfaces the user did not switch on alone', () => {
    expect(shouldBlockFeed(params({ view: 'explore' }))).toBe(false);
    expect(shouldBlockFeed(params({ enabled: { [`${IG}:reels`]: false } }))).toBe(false);
  });

  it('shows one overlay per visit, not one per content change', () => {
    expect(shouldBlockFeed(params({ lastShownAt: NOW - 500 }))).toBe(false);
    expect(shouldBlockFeed(params({ lastShownAt: NOW - FEED_BLOCK_REPEAT_MS - 1 }))).toBe(true);
  });

  it('respects "Let me carry on" until its window ends', () => {
    expect(shouldBlockFeed(params({ graceUntil: NOW + 60_000 }))).toBe(false);
    expect(shouldBlockFeed(params({ graceUntil: NOW - 1 }))).toBe(true);
  });

  it('never stacks on top of another pause', () => {
    expect(shouldBlockFeed(params({ busy: true }))).toBe(false);
  });
});

describe('the end of the feed (FF3)', () => {
  const end = 1_000_000;

  it('shows once the 10 minutes ran out, shortly after', () => {
    expect(feedEndedAfterGrace(end, end)).toBe(true);
    expect(feedEndedAfterGrace(end, end + 5 * 60_000)).toBe(true);
  });

  it('not while the window runs, not hours later, not without a window', () => {
    expect(feedEndedAfterGrace(end, end - 1)).toBe(false);
    expect(feedEndedAfterGrace(end, end + FEED_END_WINDOW_MS)).toBe(false);
    expect(feedEndedAfterGrace(null, end)).toBe(false);
  });
});

describe('skipWeek (FF2)', () => {
  it('fills the days without skips with 0, oldest first', () => {
    expect(skipWeek({ '2026-09-27': 3, '2026-09-29': 7 }, ['2026-09-27', '2026-09-28', '2026-09-29'])).toEqual([3, 0, 7]);
  });
});
