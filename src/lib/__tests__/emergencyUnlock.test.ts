let used = 0;
const granted: string[] = [];

jest.mock('@/db/repositories', () => ({
  emergencyUnlocksToday: jest.fn(async () => used),
  recordEmergencyUnlock: jest.fn(async () => {
    used += 1;
  }),
}));
jest.mock('@/store/pause', () => ({
  usePause: {
    getState: () => ({
      grantUnlock: jest.fn(async (pkg: string) => {
        granted.push(pkg);
      }),
    }),
  },
}));

// eslint-disable-next-line import/first
import { emergencyUnlock } from '@/services/emergencyUnlock';

describe('the emergency unlock', () => {
  beforeEach(() => {
    used = 0;
    granted.length = 0;
  });

  it('opens the app once a day', async () => {
    expect(await emergencyUnlock('com.instagram.android')).toBe(true);
    expect(granted).toEqual(['com.instagram.android']);
    expect(used).toBe(1);
  });

  it('refuses a second unlock the same day, whatever the screen was told', async () => {
    used = 1;
    expect(await emergencyUnlock('com.instagram.android')).toBe(false);
    expect(granted).toEqual([]);
    expect(used).toBe(1);
  });
});
