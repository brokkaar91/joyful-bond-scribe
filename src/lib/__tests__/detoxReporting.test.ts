const store: Record<string, unknown> = {};
let usageAccess = true;

jest.mock('@/config/features', () => ({ DETOX_TOGETHER_ENABLED: true }));
jest.mock('@/config/contact', () => ({ WEBSITE: 'https://getscreenlimit.com' }));
jest.mock('@/services/billing', () => ({ billingAvailable: () => true }));
jest.mock('react-native-purchases', () => ({ getAppUserID: async () => `$RCAnonymousID:${'a'.repeat(32)}` }));
jest.mock('expo-application', () => ({ getInstallReferrerAsync: async () => 'league=K7MQ2XRA' }));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('@/store/permissions', () => ({
  usePermissions: { getState: () => ({ refresh: async () => undefined, usageStats: usageAccess }) },
}));
jest.mock('@/services/usage', () => ({
  // Three finished days: 100, 150 and 90 minutes on the phone.
  completeDays: async () => [
    { key: '2026-10-13', total: 100, perPackage: {} },
    { key: '2026-10-14', total: 150, perPackage: {} },
    { key: '2026-10-15', total: 90, perPackage: {} },
  ],
}));
jest.mock('@/db/repositories', () => ({
  getSetting: async (key: string, fallback: unknown) => (key in store ? store[key] : fallback),
  setSetting: async (key: string, value: unknown) => {
    store[key] = value;
  },
}));

// eslint-disable-next-line import/first
import { pendingLeagueCode, reportFinishedDays } from '@/services/detox';

const NOW = new Date(2026, 9, 16, 9, 0);

function server() {
  const bodies: Record<string, unknown>[] = [];
  const send = (async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    return { json: async () => ({ ok: true }) } as Response;
  }) as unknown as typeof fetch;
  return { send, bodies };
}

describe('sending finished days', () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    usageAccess = true;
    // Joined on the 12th: day 1 is the 13th. Goal: 120 minutes.
    store.detoxMine = { code: 'K7MQ2XRA', usualDaily: 180, goal: 120, joinedDay: '2026-10-12' };
  });

  it('sends only "kept" or "bent" per day, never minutes or apps', async () => {
    const { send, bodies } = server();
    expect(await reportFinishedDays(send, NOW)).toBe(3);
    expect(bodies.map((b) => [b.date, b.result])).toEqual([
      ['2026-10-13', 'kept'],
      ['2026-10-14', 'bent'],
      ['2026-10-15', 'kept'],
    ]);
    for (const b of bodies) {
      expect(Object.keys(b).sort()).toEqual(['code', 'date', 'day', 'result', 'user']);
      expect(JSON.stringify(b)).not.toMatch(/100|150|90|120|180/);
    }
  });

  it('sends each day once', async () => {
    const { send, bodies } = server();
    await reportFinishedDays(send, NOW);
    await reportFinishedDays(send, NOW);
    expect(bodies).toHaveLength(3);
  });

  it('sends nothing before day 1', async () => {
    store.detoxMine = { code: 'K7MQ2XRA', usualDaily: 180, goal: 120, joinedDay: '2026-10-14' };
    const { send, bodies } = server();
    await reportFinishedDays(send, NOW);
    expect(bodies.map((b) => b.date)).toEqual(['2026-10-15']);
  });

  it('sends nothing without usage access: the group then sees "resting"', async () => {
    usageAccess = false;
    const { send, bodies } = server();
    expect(await reportFinishedDays(send, NOW)).toBe(0);
    expect(bodies).toHaveLength(0);
  });

  it('reads a league code from the install referrer once', async () => {
    expect(await pendingLeagueCode()).toBe('K7MQ2XRA');
    expect(store.detoxReferrerRead).toBe(true);
  });
});
