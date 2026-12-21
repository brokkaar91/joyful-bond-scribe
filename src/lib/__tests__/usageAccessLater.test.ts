/**
 * Usage access given during the onboarding (Geoff, 2026-10-12): what was read
 * before access came back empty, and the reveal kept showing "Nothing to
 * measure yet". An empty read must never stick.
 */
import { clearUsageCache, completeDays } from '../../services/usage';

const mockGetUsageEvents = jest.fn();
const getUsageEvents = mockGetUsageEvents;

jest.mock('@/native/PauseLoopNative', () => ({
  PauseLoopNative: { getUsageEvents: (...args: unknown[]) => mockGetUsageEvents(...args) },
}));

// Nothing kept yet: every day comes from Android here (see keptDays.test.ts).
jest.mock('@/services/dayStore', () => ({ storedDays: async () => [], storeDays: async () => undefined }));

const MIN = 60_000;
const NOW = new Date(2026, 9, 12, 20, 5);
const YESTERDAY_10 = new Date(2026, 9, 11, 10, 0).getTime();

describe('screen time read before and after usage access', () => {
  beforeEach(() => {
    clearUsageCache();
    getUsageEvents.mockReset();
  });

  it('reads again after an empty answer, so the week appears once access is on', async () => {
    getUsageEvents.mockResolvedValueOnce({ events: [], ignored: new Set<string>() });
    const before = await completeDays(7, NOW);
    expect(before.every((d) => d.total === 0)).toBe(true);

    getUsageEvents.mockResolvedValueOnce({
      events: [
        { pkg: 'com.instagram.android', component: 1, kind: 'resume', t: YESTERDAY_10 },
        { pkg: 'com.instagram.android', component: 1, kind: 'pause', t: YESTERDAY_10 + 40 * MIN },
      ],
      ignored: new Set<string>(),
    });
    const after = await completeDays(7, NOW);
    expect(getUsageEvents).toHaveBeenCalledTimes(2);
    expect(after[after.length - 1]!.total).toBe(40);
  });

  it('keeps a day with real use cached, so it is not asked again', async () => {
    getUsageEvents.mockResolvedValue({
      events: [
        { pkg: 'com.instagram.android', component: 1, kind: 'resume', t: YESTERDAY_10 },
        { pkg: 'com.instagram.android', component: 1, kind: 'pause', t: YESTERDAY_10 + 15 * MIN },
      ],
      ignored: new Set<string>(),
    });
    await completeDays(1, NOW);
    await completeDays(1, NOW);
    expect(getUsageEvents).toHaveBeenCalledTimes(1);
  });
});
