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

export const usePermissions = create<PermissionsState>((set, get) => ({
  accessibility: false,
  usageStats: false,
  overlay: false,
  notifications: false,
  serviceHealthy: false,
  nativeAvailable: PauseLoopNative.available,
  checked: false,

  async refresh() {
    const status = await PauseLoopNative.getPermissionStatus();
    // Usage access just given: what was read before it came back empty.
    if (status.usageStats && !get().usageStats) clearUsageCache();
    set({ ...status, checked: true });
  },

  watch() {
    const sub = PauseLoopNative.onPermissionChange((status) => {
      if (status.usageStats && !get().usageStats) clearUsageCache();
      set({ ...status, checked: true });
    });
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
}));
