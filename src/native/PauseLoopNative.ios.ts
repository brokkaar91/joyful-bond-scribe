import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';

import type { UsageEvent } from '@/lib/usage';
import { ScreenTime, type ScreenTimePermission } from './ScreenTimeNative';
import type { InstalledApp, PermissionStatus } from './types';

export type { InstalledApp, PermissionStatus };

/**
 * The iPhone's answers to what the shared screens ask of the phone. Apple has
 * one permission where Android has three: Screen Time. What closes and opens
 * apps goes through ScreenTimeNative.
 */

export const isNativeAvailable = true;

async function statusOf(permission: ScreenTimePermission): Promise<PermissionStatus> {
  const allowed = permission === 'approved' || permission === 'data';
  const { granted } = await Notifications.getPermissionsAsync();
  return { accessibility: allowed, serviceHealthy: allowed, overlay: allowed, usageStats: permission === 'data', notifications: granted };
}

/** Apple's own question. An answer within a second means that it did not come up: then the switch is in Settings. */
async function ask(enough: readonly ScreenTimePermission[]): Promise<void> {
  const asked = Date.now();
  const { status } = await ScreenTime.askPermission();
  if (Date.now() - asked < 1000 && !enough.includes(status)) await Linking.openSettings();
}
const askToStepIn = () => ask(['approved', 'data']);
const askForMinutes = () => ask(['data']);

export const PauseLoopNative = {
  available: isNativeAvailable,

  getPermissionStatus: () => statusOf(ScreenTime.permission()),
  onPermissionChange(listener: (s: PermissionStatus) => void): { remove: () => void } {
    return ScreenTime.onPermission((permission) => void statusOf(permission).then(listener));
  },
  openAccessibilitySettings: askToStepIn,
  openUsageAccessSettings: askForMinutes,
  openOverlaySettings: askToStepIn,
  openNotificationSettings: () => Linking.openSettings(),

  /** Every app with its name in the EU; elsewhere the ones chosen in Apple's list. */
  async getInstalledApps(): Promise<InstalledApp[]> {
    const apps = await (ScreenTime.permission() === 'data' ? ScreenTime.installedApps() : ScreenTime.apps()).catch(() => ScreenTime.apps());
    return apps.map((a) => ({ packageName: a.id, label: a.name ?? '', iconBase64: null }));
  },

  /** An iPhone does not say when an app was opened. Its minutes: src/services/usageLog.ios.ts. */
  async getUsageEvents(_start: Date, _end: Date): Promise<{ events: UsageEvent[]; ignored: Set<string> }> {
    return { events: [], ignored: new Set() };
  },

  // Not on an iPhone: blocks are in the plan (src/services/foregroundWatcher.ios.ts),
  // and there is no scroll meter, no alarm to read and no maker's battery setting.
  async setQuietUntil(_packageName: string, _until: Date): Promise<void> {},
  async scheduleDeepPause(_id: string, _start: Date, _end: Date): Promise<void> {},
  async cancelDeepPause(_id: string): Promise<void> {},
  hasScrollMeter: () => false,
  async getScrolledMeters(_day: string): Promise<Record<string, number>> {
    return {};
  },
  async getNextAlarm(): Promise<Date | null> {
    return null;
  },
  getOemName: async () => 'apple',
  openOemAutostartSettings: async () => false,
  requestPinWidget: async (_name: string) => false,
};
