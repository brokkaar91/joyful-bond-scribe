/** The week of before, read right after the yes (store/onboarding.ts), on both phones. */
// Loading the store anew for each phone takes a while on a busy machine.
jest.setTimeout(30_000);

const mockPhone = { os: 'android', readyAt: 0, asked: 0, answerMs: 0 };

jest.mock('react-native', () => ({
  Platform: {
    get OS() {
      return mockPhone.os;
    },
  },
}));
jest.mock('../../services/usage', () => ({
  completeDays: async () => {
    mockPhone.asked++;
    if (mockPhone.answerMs) await new Promise((r) => setTimeout(r, mockPhone.answerMs));
    const total = Date.now() >= mockPhone.readyAt ? 60 : 0;
    return [{ key: '1', perPackage: total ? { 'com.instagram.android': total } : {}, total }];
  },
  clearUsageCache: () => undefined,
  lastNightUse: async () => null,
}));
jest.mock('../../store/permissions', () => ({ usePermissions: { getState: () => ({ usageStats: true }) } }));
jest.mock('../../store/settings', () => ({ useSettings: { getState: () => ({ baseline: null, setBaseline: async () => undefined }) } }));

/** The minutes a day it finds, how often it asked, and how long that took. */
async function measure(os: string, readyAfterMs: number, answerMs = 0): Promise<{ daily: number; asked: number; ms: number }> {
  jest.resetModules();
  const start = Date.now();
  Object.assign(mockPhone, { os, readyAt: start + readyAfterMs, asked: 0, answerMs });
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- a fresh one for each phone
  const { useOnboarding } = require('../../store/onboarding') as typeof import('../../store/onboarding');
  let daily = null as number | null;
  void useOnboarding.getState().measure().then((m) => (daily = m?.daily ?? -1));
  while (daily === null) await jest.advanceTimersByTimeAsync(100);
  return { daily, asked: mockPhone.asked, ms: Date.now() - start };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('is there at once on a phone that is ready', async () => {
  expect(await measure('android', 0)).toMatchObject({ daily: 60, asked: 1 });
  expect(await measure('ios', 0)).toMatchObject({ daily: 60, asked: 1 });
});

it('gets one more try on Android', async () => {
  expect(await measure('android', 1000)).toMatchObject({ daily: 60, asked: 2 });
  expect(await measure('android', 5000)).toMatchObject({ daily: 0, asked: 2 });
});

it('gets a few seconds on an iPhone, and no more than that', async () => {
  expect(await measure('ios', 5000)).toMatchObject({ daily: 60 });
  const never = await measure('ios', Infinity);
  expect(never.daily).toBe(0);
  expect(never.ms).toBeLessThan(10_000);
  // Apple took its time for the first answer already: one more, as on Android.
  expect(await measure('ios', Infinity, 8000)).toMatchObject({ daily: 0, asked: 2 });
});
