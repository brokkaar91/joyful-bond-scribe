import type { PermissionStatus } from '@/native/PauseLoopNative';

let mockStatus: PermissionStatus;
let mockTell: (s: PermissionStatus) => void = () => undefined;
jest.mock('@/native/PauseLoopNative', () => ({
  PauseLoopNative: {
    available: true,
    getPermissionStatus: () => Promise.resolve(mockStatus),
    onPermissionChange: (listener: (s: PermissionStatus) => void) => {
      mockTell = listener;
      return { remove: () => undefined };
    },
  },
}));
jest.mock('@/services/usage', () => ({ clearUsageCache: () => undefined }));

import { usePermissions } from '@/store/permissions';

const on: PermissionStatus = { accessibility: true, serviceHealthy: true, usageStats: true, overlay: false, notifications: true };
const connecting: PermissionStatus = { ...on, serviceHealthy: false };
const { refresh, watch } = usePermissions.getState();

beforeEach(() => {
  jest.useFakeTimers();
  usePermissions.setState({ accessibility: false, serviceHealthy: false, usageStats: false, checked: false });
  watch();
});
afterEach(async () => {
  await jest.advanceTimersByTimeAsync(10_000);
  jest.useRealTimers();
});

const seen = () => {
  const { checked, serviceHealthy } = usePermissions.getState();
  return { checked, serviceHealthy };
};

/** Seen on a real Android (2026-12-27): after an update the light stayed red while everything worked. */
describe('the light on Today', () => {
  it('says nothing while Android is still connecting the service, and is right as soon as it has', async () => {
    mockStatus = connecting;
    await refresh();
    expect(seen()).toEqual({ checked: false, serviceHealthy: false });
    await jest.advanceTimersByTimeAsync(1_000);
    mockTell(on);
    expect(seen()).toEqual({ checked: true, serviceHealthy: true });
    // The second look is off, so an old answer can never come after it.
    await jest.advanceTimersByTimeAsync(10_000);
    expect(seen()).toEqual({ checked: true, serviceHealthy: true });
  });

  it('does say it when the service stays away', async () => {
    mockStatus = connecting;
    await refresh();
    await jest.advanceTimersByTimeAsync(5_000);
    expect(seen()).toEqual({ checked: true, serviceHealthy: false });
  });

  it('keeps a green light for a moment when the connection drops, and then believes it', async () => {
    mockStatus = on;
    await refresh();
    mockStatus = connecting;
    mockTell(connecting);
    expect(seen()).toEqual({ checked: true, serviceHealthy: true });
    await jest.advanceTimersByTimeAsync(5_000);
    expect(seen()).toEqual({ checked: true, serviceHealthy: false });
  });

  it('says at once that the switch itself is off', async () => {
    mockStatus = { ...on, accessibility: false, serviceHealthy: false };
    await refresh();
    expect(seen()).toEqual({ checked: true, serviceHealthy: false });
  });
});
