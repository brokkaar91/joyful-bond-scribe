import { create } from 'zustand';

import { PauseLoopNative, type PermissionStatus } from '@/native/PauseLoopNative';
import { clearUsageCache } from '@/services/usage';

export type PermissionsState = PermissionStatus & {
  /** False on a simulator or any build without the native module. */
  nativeAvailable: boolean;
  checked: boolean;
  refresh: () => Promise<void>;
  watch: () => () => void;
  /** True when detection can work at all — either path is enough (rule 3). */
  canDetect: () => boolean;
  /** True when the fast path is missing, so pauses arrive a little later. */
  isDegraded: () => boolean;
};

/** Android needs a moment to connect the service after a start or an update. */
const CONNECT_MS = 5_000;
let secondLook: ReturnType<typeof setTimeout> | null = null;

export const usePermissions = create<PermissionsState>((set, get) => {
  /**
   * What Android just said. "Switched on, but not connected" is bad news that is
   * often over in a second, so it waits for a second look; until then the light
   * stays as it was. Everything else counts at once.
   */
  function take(status: PermissionStatus) {
    // Usage access just given: what was read before it came back empty.
    if (status.usageStats && !get().usageStats) clearUsageCache();
    const connecting = status.accessibility && !status.serviceHealthy;
    if (!connecting && secondLook) {
      clearTimeout(secondLook);
      secondLook = null;
    }
    if (!connecting) return set({ ...status, checked: true });
    set({ ...status, serviceHealthy: get().accessibility && get().serviceHealthy });
    secondLook ??= setTimeout(() => {
      secondLook = null;
      void PauseLoopNative.getPermissionStatus().then((s) => set({ ...s, checked: true })).catch(() => undefined);
    }, CONNECT_MS);
  }

  return {
    accessibility: false,
    usageStats: false,
    overlay: false,
    notifications: false,
    serviceHealthy: false,
    nativeAvailable: PauseLoopNative.available,
    checked: false,

    async refresh() {
      take(await PauseLoopNative.getPermissionStatus());
    },

    watch() {
      const sub = PauseLoopNative.onPermissionChange(take);
      return () => sub?.remove();
    },

    canDetect() {
      const s = get();
      return (s.accessibility && s.serviceHealthy) || s.usageStats;
    },

    isDegraded() {
      const s = get();
      return !(s.accessibility && s.serviceHealthy) && s.usageStats;
    },
  };
});
