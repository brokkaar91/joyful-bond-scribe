jest.mock('expo-notifications', () => ({ addNotificationResponseReceivedListener: jest.fn(), dismissNotificationAsync: jest.fn() }));
const scheduled: string[] = [];
const cancelled: string[] = [];

jest.mock('@/services/notifications', () => ({
  scheduleIntentionCheck: jest.fn(async () => {
    const id = `check-${scheduled.length + 1}`;
    scheduled.push(id);
    return id;
  }),
  scheduleNudge: jest.fn(async () => null),
  cancelNudge: jest.fn(async (id: string) => {
    cancelled.push(id);
  }),
}));
jest.mock('@/db/repositories', () => ({
  listGoals: jest.fn(async () => []),
  nudgeSentToday: jest.fn(async () => false),
  nudgesToday: jest.fn(async () => ({ count: 0, lastSentAt: null })),
  recordNudge: jest.fn(async () => undefined),
}));
jest.mock('@/services/usage', () => ({ today: jest.fn() }));
jest.mock('@/store/settings', () => ({ useSettings: { getState: () => ({ isModuleOn: () => false }) } }));
jest.mock('@/store/usage', () => ({ useUsage: { getState: () => ({ apps: [], budgetMin: 0 }) } }));

// eslint-disable-next-line import/first
import { nudgeOnSwitch, startIntentionCheck } from '@/services/nudges';

const YT = 'com.google.android.youtube';

describe('the "your minutes are up" check-in', () => {
  beforeEach(() => {
    scheduled.length = 0;
    cancelled.length = 0;
  });

  it('stays while the user is still in the app', async () => {
    await startIntentionCheck(YT, 'YouTube', 10);
    await nudgeOnSwitch(YT);
    expect(scheduled).toHaveLength(1);
    expect(cancelled).toEqual([]);
    await nudgeOnSwitch(null); // clean up for the next test
  });

  it('is cancelled when they switch to another app', async () => {
    await startIntentionCheck(YT, 'YouTube', 10);
    await nudgeOnSwitch('com.whatsapp');
    expect(cancelled).toEqual([scheduled[0]]);
  });

  it('is cancelled when the screen goes off or ScreenLimit opens', async () => {
    await startIntentionCheck(YT, 'YouTube', 10);
    await nudgeOnSwitch(null);
    expect(cancelled).toEqual([scheduled[0]]);
  });

  it('replaces an earlier one instead of stacking', async () => {
    await startIntentionCheck(YT, 'YouTube', 10);
    await startIntentionCheck(YT, 'YouTube', 5);
    expect(cancelled).toEqual([scheduled[0]]);
    await nudgeOnSwitch(null);
  });
});
