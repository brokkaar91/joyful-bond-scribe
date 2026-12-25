import { pauseShape } from '../firmness';
import { PAUSE_SETTLE_MS, graceUntil, isPauseAbandoned, staysInApp } from '../pauseDecision';

const NOW = new Date(2026, 8, 21, 20, 0);

describe('graceUntil', () => {
  it('defaults to 10 minutes', () => {
    expect(graceUntil(NOW).getTime() - NOW.getTime()).toBe(10 * 60_000);
  });

  it('uses the intention length when one was set', () => {
    expect(graceUntil(NOW, 15).getTime() - NOW.getTime()).toBe(15 * 60_000);
  });

  it('falls back to the default for a nonsense intention', () => {
    expect(graceUntil(NOW, 0).getTime() - NOW.getTime()).toBe(10 * 60_000);
  });
});

describe('pauseShape (growing pause, 2026-09-28)', () => {
  const loops = (firmness: 'gentle' | 'balanced' | 'strict') => [0, 1, 2, 3, 9].map((n) => pauseShape(firmness, n).loops);
  it('breathes a round longer with every open today, up to a maximum', () => {
    expect(loops('gentle')).toEqual([1, 2, 2, 2, 2]);
    expect(loops('balanced')).toEqual([1, 2, 3, 3, 3]);
    expect(loops('strict')).toEqual([2, 3, 4, 4, 4]);
  });
});

describe('isPauseAbandoned', () => {
  const shown = NOW.getTime();

  it('treats events during the app launch as part of the same open', () => {
    expect(isPauseAbandoned(shown, shown + PAUSE_SETTLE_MS - 1)).toBe(false);
  });

  it('treats a later app switch as the user leaving the pause', () => {
    expect(isPauseAbandoned(shown, shown + PAUSE_SETTLE_MS + 1)).toBe(true);
  });

  it('is never true when no pause is showing', () => {
    expect(isPauseAbandoned(null, shown + 60_000)).toBe(false);
  });
});

describe('staysInApp', () => {
  it('keeps the opening pause away while you stay in the app', () => {
    expect(staysInApp('com.instagram.android', 'com.instagram.android')).toBe(true);
  });
  it('pauses again after leaving, or for another app', () => {
    expect(staysInApp(null, 'com.instagram.android')).toBe(false);
    expect(staysInApp('com.zhiliaoapp.musically', 'com.instagram.android')).toBe(false);
  });
});
