import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';

import { canBeOpened, mayPull } from '@/data/iphoneApps';
import { inTime } from '@/lib/patience';
import type { UsageEvent } from '@/lib/usage';
import { ScreenTime, type PhoneApp, type ScreenTimePermission } from './ScreenTimeNative';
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

/** How long Apple may take to list the apps on this phone. */
const LIST_MS = 5000;
const AGAIN_MS = 500;
/**
 * Every app on this iPhone, or null when Apple does not say. We hear of the yes before
 * iOS is done with it (3 ms, simulator 2026-12-24), and until then it refuses: so ask again.
 */
async function everyApp(): Promise<PhoneApp[] | null> {
  const until = Date.now() + LIST_MS;
  for (let left = LIST_MS; left > 0; left = until - Date.now()) {
    const found = await inTime(ScreenTime.installedApps(), left, null).catch(() => null);
    if (found?.length) return found;
    await new Promise((r) => setTimeout(r, AGAIN_MS));
  }
  return null;
}
/** Android's category for social media: "this app can hold you" (src/lib/appGroups.ts). */
const PULLS = 4;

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

  /** Every app in the EU; elsewhere, or when Apple does not answer, the ones it has shown us before. */
  async getInstalledApps(): Promise<InstalledApp[]> {
    const all = ScreenTime.permission() === 'data' ? await everyApp() : null;
    return (all ?? (await ScreenTime.apps()))
      .filter((a) => !a.lost && canBeOpened(a.id))
      .map((a) => ({ packageName: a.id, label: a.name ?? '', iconBase64: null, ...(mayPull(a.id) ? { category: PULLS } : {}) }));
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
