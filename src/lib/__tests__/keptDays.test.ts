/**
 * Days that are over are kept on the phone (docs/DECISIONS.md, 2026-12-21).
 * Android forgets its usage log after about a week; "time back since the
 * start" stopped growing right there, and a month was mostly empty.
 */
import { dayKey } from '../day';
import type { DayUsage } from '../usage';
import { clearUsageCache, completeDays, daysSince } from '../../services/usage';

const IG = 'com.instagram.android';
const MIN = 60_000;
const NOW = new Date(2026, 11, 21, 20, 0);
const at = (daysAgo: number, hour: number) => new Date(2026, 11, 21 - daysAgo, hour, 0).getTime();

const mockAsk = jest.fn();
const mockKept = new Map<string, DayUsage>();
let mockBroken = false;

jest.mock('@/native/PauseLoopNative', () => ({
  PauseLoopNative: { getUsageEvents: (...args: unknown[]) => mockAsk(...args) },
}));
jest.mock('@/services/dayStore', () => ({
  storedDays: async (first: string, last: string) => {
    if (mockBroken) throw new Error('no database');
    return [...mockKept.values()].filter((d) => d.key >= first && d.key <= last);
  },
  storeDays: async (days: DayUsage[]) => {
    if (mockBroken) throw new Error('no database');
    for (const d of days) mockKept.set(d.key, d);
  },
}));

/** Half an hour of Instagram at noon, on each of the last `days` days: all Android still has. */
function androidKeeps(days: number) {
  mockAsk.mockImplementation(async (from: Date, to: Date) => ({
    ignored: new Set<string>(),
    events: Array.from({ length: days }, (_, i) => days - i)
      .flatMap((ago) => [
        { pkg: IG, component: 1, kind: 'resume', t: at(ago, 12) },
        { pkg: IG, component: 1, kind: 'pause', t: at(ago, 12) + 30 * MIN },
        // Something at night too, so the next day is not the first thing in the log.
        { pkg: 'com.android.chrome', component: 2, kind: 'resume', t: at(ago, 22) },
        { pkg: 'com.android.chrome', component: 2, kind: 'pause', t: at(ago, 22) + 5 * MIN },
      ])
      .filter((e) => e.t >= from.getTime() && e.t <= to.getTime()),
  }));
}

const minutes = (days: DayUsage[]) => days.map((d) => d.perPackage[IG] ?? 0);

describe('days that are over', () => {
  beforeEach(() => {
    clearUsageCache();
    mockAsk.mockReset();
    mockKept.clear();
    mockBroken = false;
  });

  it('are still there once Android has forgotten them', async () => {
    androidKeeps(7);
    await completeDays(7, NOW);
    // Two weeks later Android only has its last days; the ones before come from us.
    clearUsageCache();
    mockAsk.mockResolvedValue({ events: [], ignored: new Set<string>() });
    const later = await completeDays(7, NOW);
    // The oldest day was the first in Android's log, so it may have been cut off: not kept.
    expect(minutes(later)).toEqual([0, 30, 30, 30, 30, 30, 30]);
  });

  it('does not keep a day the log cut off halfway', async () => {
    androidKeeps(3);
    const days = await completeDays(5, NOW);
    expect(minutes(days)).toEqual([0, 0, 30, 30, 30]);
    expect([...mockKept.keys()].sort()).toEqual([dayKey(new Date(at(2, 12))), dayKey(new Date(at(1, 12)))]);
  });

  it('count for "since the start", without the day of setting up', async () => {
    for (let ago = 40; ago >= 1; ago--) {
      const key = dayKey(new Date(at(ago, 12)));
      mockKept.set(key, { key, total: 100, perPackage: { [IG]: 20 }, opens: {} });
    }
    mockAsk.mockResolvedValue({ events: [], ignored: new Set<string>() });
    const days = await daysSince(at(30, 18), 90, NOW);
    expect(days).toHaveLength(29);
    expect(minutes(days).every((m) => m === 20)).toBe(true);
  });

  it('are asked of Android only when we do not have them', async () => {
    for (let ago = 7; ago >= 1; ago--) {
      const key = dayKey(new Date(at(ago, 12)));
      mockKept.set(key, { key, total: 50, perPackage: {}, opens: {} });
    }
    await completeDays(7, NOW);
    expect(mockAsk).not.toHaveBeenCalled();
  });

  it('a database that does not answer never hides what Android knows', async () => {
    mockBroken = true;
    androidKeeps(7);
    expect(minutes(await completeDays(3, NOW))).toEqual([30, 30, 30]);
  });
});
