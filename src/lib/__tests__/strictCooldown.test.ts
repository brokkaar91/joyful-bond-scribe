let used = 0;
let stored: Record<string, unknown> = {};
const granted: { pkg: string; until: number }[] = [];
const cancelled: string[] = [];

jest.mock('@/db/repositories', () => ({
  emergencyUnlocksToday: jest.fn(async () => used),
  recordEmergencyUnlock: jest.fn(async () => {
    used += 1;
  }),
  getSetting: jest.fn(async (key: string, fallback: unknown) => stored[key] ?? fallback),
  setSetting: jest.fn(async (key: string, value: unknown) => {
    stored[key] = value;
  }),
}));
jest.mock('@/services/notifications', () => ({
  scheduleCooldownDone: jest.fn(async () => 'note-1'),
  cancelNudge: jest.fn(async (id: string) => {
    cancelled.push(id);
  }),
}));
jest.mock('@/store/pause', () => ({
  usePause: {
    getState: () => ({
      grantUnlock: jest.fn(async (pkg: string, until: Date) => {
        granted.push({ pkg, until: until.getTime() });
      }),
    }),
  },
}));

// eslint-disable-next-line import/first
import {
  cancelStrictCooldown,
  openAfterCooldown,
  startStrictCooldown,
  strictCooldownState,
} from '@/services/strictCooldown';

const IG = 'com.instagram.android';
const T = new Date(2026, 8, 28, 14, 0);
const at = (min: number) => new Date(T.getTime() + min * 60_000);

describe('the strict cooldown', () => {
  beforeEach(() => {
    used = 0;
    stored = {};
    granted.length = 0;
    cancelled.length = 0;
  });

  it('opens the app for 10 minutes only after the wait', async () => {
    await startStrictCooldown(IG, 'Instagram', T);
    expect(await openAfterCooldown(IG, at(14))).toBe(false);
    expect(granted).toEqual([]);

    expect(await openAfterCooldown(IG, at(15))).toBe(true);
    expect(granted).toEqual([{ pkg: IG, until: at(25).getTime() }]);
    expect(used).toBe(1);
    // Used up: the next early open needs a new wait.
    expect((await strictCooldownState(IG, at(16))).cooldown).toBeNull();
    expect(await openAfterCooldown(IG, at(16))).toBe(false);
  });

  it('makes the next wait longer the same day', async () => {
    used = 1;
    const c = await startStrictCooldown(IG, 'Instagram', T);
    expect(c.readyAt - c.startedAt).toBe(30 * 60_000);
  });

  it('keeps a running wait instead of starting over', async () => {
    const first = await startStrictCooldown(IG, 'Instagram', T);
    const again = await startStrictCooldown(IG, 'Instagram', at(5));
    expect(again).toEqual(first);
  });

  it('"Keep it closed" ends the wait and its notification', async () => {
    await startStrictCooldown(IG, 'Instagram', T);
    await cancelStrictCooldown(IG);
    expect(cancelled).toEqual(['note-1']);
    expect(await openAfterCooldown(IG, at(15))).toBe(false);
    expect(used).toBe(0);
  });

  it('never opens an app that nobody waited for, whatever the screen was told', async () => {
    expect(await openAfterCooldown(IG, T)).toBe(false);
    expect(granted).toEqual([]);
  });
});
