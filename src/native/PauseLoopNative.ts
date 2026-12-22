import { requireNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';
import type { EventSubscription } from 'expo-modules-core';

import type { UsageEvent, UsageEventKind } from '@/lib/usage';

/**
 * TypeScript face of modules/pauseloop-native. Keep the native side thin: it
 * reports what is on screen and shows the pause, and all decisions are made
 * here in TypeScript (CLAUDE.md rule 10).
 */

/** Not an app: what the native side reports when the screen goes off. */
export const SCREEN_OFF = 'screen.off';

/** Not an app either: what the native side reports when the home screen (or recents) comes to the front. */
export const HOME_SCREEN = 'home.screen';

export type ForegroundEvent = {
  packageName: string;
  /**
   * 'accessibility' is fast; 'usage-stats' is the slower fallback path;
   * 'screen' is the screen going off (packageName SCREEN_OFF);
   * 'home' is the home screen coming up (packageName HOME_SCREEN);
   * 'doomscroll' is the Scroll limit's timer finding the app still in front.
   */
  source: 'accessibility' | 'usage-stats' | 'screen' | 'home' | 'doomscroll';
  timestamp: number;
  /**
   * True when the user selected this app. Every app switch is reported, not just
   * the watched ones, because closing the previous app's usage session depends
   * on knowing the user left it.
   */
  watched: boolean;
};

export type BrowserUrlEvent = {
  packageName: string;
  /** The URL bar text only — never page content (CLAUDE.md rule 2). */
  host: string;
  timestamp: number;
};

export type PermissionStatus = {
  accessibility: boolean;
  usageStats: boolean;
  overlay: boolean;
  notifications: boolean;
  /** True when the accessibility service was killed by the OEM or an update. */
  serviceHealthy: boolean;
};

export type InstalledApp = {
  packageName: string;
  label: string;
  /** PNG, base64. Only launcher apps, listed via <queries>. */
  iconBase64: string | null;
  /** Android's ApplicationInfo.category (0 game, 1 audio, 2 video, 3 image, 4 social, 5 news, 6 maps, 7 productivity), -1 none. */
  category?: number;
};

/** The compact form the native side sends; decoded by getUsageEvents. */
type RawUsageEvents = {
  names: string[];
  p: number[];
  c: number[];
  k: number[];
  t: number[];
  ignored: string[];
};

const KINDS: Record<number, UsageEventKind> = { 1: 'resume', 2: 'pause', 3: 'screenOff' };

type NativeModuleShape = {
  start(): Promise<void>;
  stop(): Promise<void>;
  getPermissionStatus(): Promise<PermissionStatus>;
  openAccessibilitySettings(): Promise<void>;
  openUsageAccessSettings(): Promise<void>;
  openOverlaySettings(): Promise<void>;
  openNotificationSettings(): Promise<void>;
  // Optional: a build from before the trial has none.
  openAppInfo?(packageName: string): Promise<boolean>;
  openOemAutostartSettings(): Promise<boolean>;
  getInstalledApps(): Promise<InstalledApp[]>;
  getUsageEvents(startMs: number, endMs: number): Promise<RawUsageEvents>;
  showPause(packageName: string, route: string): Promise<boolean>;
  goHome(): Promise<void>;
  closePause(): Promise<void>;
  consumePendingPause(): Promise<string | null>;
  setWatchedPackages(packages: string[]): Promise<void>;
  // Optional: a build from before them has none.
  setWakeRules?(rules: string[]): Promise<void>;
  setQuietUntil?(packageName: string, untilMs: number): Promise<void>;
  setGuardRules?(rules: string[]): Promise<void>;
  setContentReadingPackages(packages: string[]): Promise<void>;
  scheduleDeepPause(id: string, startMs: number, endMs: number): Promise<void>;
  cancelDeepPause(id: string): Promise<void>;
  // Doomscroll limit. Optional: a build from before it has none of these.
  scheduleDoomscrollCheck?(packageName: string, atMs: number): Promise<void>;
  cancelDoomscrollCheck?(): Promise<void>;
  getScrolledMeters?(day: string): Promise<Record<string, number>>;
  startDim?(packageName: string, rampMs: number, maxAlpha: number): Promise<boolean>;
  stopDim?(): Promise<void>;
  getOemName(): Promise<string>;
  isSystemDark?(): Promise<boolean>;
  // Optional: a build from before it has none.
  getNextAlarm?(): Promise<number | null>;
  requestPinWidget?(name: string): Promise<boolean>;
  // The Focus tile (the trial). Optional, as above.
  setFocusTile?(ready: boolean, endsAtMs: number, strict: boolean, minutes: number, packages: string[], untilText: string): Promise<void>;
  takeFocusTile?(): Promise<string | null>;
  requestFocusTile?(): Promise<'added' | 'no' | 'unsupported'>;
  addListener(event: string, listener: (payload: unknown) => void): EventSubscription;
};

/**
 * The module is absent on a simulator, in a bare Expo Go client and on any
 * non-Android platform. The app must still run — degraded, without detection —
 * rather than crash on import, so we fall back to a stub.
 */
function load(): NativeModuleShape | null {
  if (Platform.OS !== 'android') return null;
  try {
    return requireNativeModule<NativeModuleShape>('PauseLoopNative');
  } catch {
    return null;
  }
}

const native = load();

export const isNativeAvailable = native !== null;

const NO_PERMISSIONS: PermissionStatus = {
  accessibility: false,
  usageStats: false,
  overlay: false,
  notifications: false,
  serviceHealthy: false,
};

export const PauseLoopNative = {
  available: isNativeAvailable,

  async start(): Promise<void> {
    await native?.start();
  },
  async stop(): Promise<void> {
    await native?.stop();
  },
  async getPermissionStatus(): Promise<PermissionStatus> {
    return (await native?.getPermissionStatus()) ?? NO_PERMISSIONS;
  },
  async openAccessibilitySettings(): Promise<void> {
    await native?.openAccessibilitySettings();
  },
  async openUsageAccessSettings(): Promise<void> {
    await native?.openUsageAccessSettings();
  },
  async openOverlaySettings(): Promise<void> {
    await native?.openOverlaySettings();
  },
  async openNotificationSettings(): Promise<void> {
    await native?.openNotificationSettings();
  },
  /** An app's own page in Android's settings. */
  async openAppInfo(packageName: string): Promise<void> {
    await native?.openAppInfo?.(packageName);
  },
  /** False when we have no deep link for this OEM; the UI then shows steps. */
  async openOemAutostartSettings(): Promise<boolean> {
    return (await native?.openOemAutostartSettings()) ?? false;
  },
  async getInstalledApps(): Promise<InstalledApp[]> {
    return (await native?.getInstalledApps()) ?? [];
  },
  /**
   * Android's own usage events for a time range. Turn them into minutes with
   * src/lib/usage.ts — or, more simply, use src/services/usage.ts.
   */
  async getUsageEvents(
    start: Date,
    end: Date,
  ): Promise<{ events: UsageEvent[]; ignored: Set<string> }> {
    const raw = await native?.getUsageEvents(start.getTime(), end.getTime());
    if (!raw) return { events: [], ignored: new Set() };
    const events: UsageEvent[] = [];
    for (let i = 0; i < raw.t.length; i++) {
      const kind = KINDS[raw.k[i] ?? 0];
      const pkg = raw.names[raw.p[i] ?? -1];
      if (!kind || pkg === undefined) continue;
      events.push({ pkg, component: raw.c[i] ?? 0, kind, t: raw.t[i] ?? 0 });
    }
    return { events, ignored: new Set(raw.ignored) };
  },
  /**
   * Bring the pause UI to the front, over the app the user just opened. Returns
   * false when there is nothing to bring forward (the app was killed).
   */
  async showPause(packageName: string, route: string): Promise<boolean> {
    return (await native?.showPause(packageName, route)) ?? false;
  },
  /** "Let it go" sends the user home; it never kills the other app. */
  async goHome(): Promise<void> {
    await native?.goHome();
  },
  /**
   * Close the pause and step out of the way, back to the app the user chose to
   * open. It is still open behind us: we never close another app.
   */
  async closePause(): Promise<void> {
    await native?.closePause();
  },
  /**
   * The watched app that was opened while this JavaScript was not running, if
   * any. The native side brought our UI up for it; we decide what it gets.
   */
  /** When a watched app may bring ScreenLimit up while its JavaScript is not running (src/lib/wakeRules.ts). */
  async setWakeRules(rules: string[]): Promise<void> {
    await native?.setWakeRules?.(rules);
  },
  /** The user was let into this app until then: the native side must not come forward. */
  async setQuietUntil(packageName: string, until: Date): Promise<void> {
    await native?.setQuietUntil?.(packageName, until.getTime());
  },
  /** Gambling and adult site rules (src/lib/siteCategories.ts), for when ScreenLimit is not running. */
  async setGuardRules(rules: string[]): Promise<void> {
    await native?.setGuardRules?.(rules);
  },
  async consumePendingPause(): Promise<string | null> {
    return (await native?.consumePendingPause()) ?? null;
  },
  /** The packages the service should react to at all. */
  async setWatchedPackages(packages: string[]): Promise<void> {
    await native?.setWatchedPackages(packages);
  },
  /**
   * The ONLY packages whose window content may be read, and only while Site
   * block or Browser AI is on (CLAUDE.md rule 2). An empty list means the
   * service reads nothing but the foreground package name.
   */
  async setContentReadingPackages(packages: string[]): Promise<void> {
    await native?.setContentReadingPackages(packages);
  },
  async scheduleDeepPause(id: string, start: Date, end: Date): Promise<void> {
    await native?.scheduleDeepPause(id, start.getTime(), end.getTime());
  },
  async cancelDeepPause(id: string): Promise<void> {
    await native?.cancelDeepPause(id);
  },
  /** Doomscroll limit: report `packageName` again at `at`, if it is still in front then. */
  async scheduleDoomscrollCheck(packageName: string, at: Date): Promise<void> {
    await native?.scheduleDoomscrollCheck?.(packageName, at.getTime());
  },
  async cancelDoomscrollCheck(): Promise<void> {
    await native?.cancelDoomscrollCheck?.();
  },
  /** True when this build has the scroll meter (older native builds do not). */
  hasScrollMeter(): boolean {
    return typeof native?.getScrolledMeters === 'function';
  },
  /** Meters scrolled per chosen app on a day ("2026-09-25"). Distance only, never content. */
  async getScrolledMeters(day: string): Promise<Record<string, number>> {
    return (await native?.getScrolledMeters?.(day)) ?? {};
  },
  /** Slowly dim the screen over `packageName`; false without the accessibility service. */
  async startDim(packageName: string, rampMs: number, maxAlpha: number): Promise<boolean> {
    return (await native?.startDim?.(packageName, rampMs, maxAlpha)) ?? false;
  },
  async stopDim(): Promise<void> {
    await native?.stopDim?.();
  },
  async getOemName(): Promise<string> {
    return (await native?.getOemName()) ?? 'unknown';
  },
  /** Whether the phone itself is in dark mode; ScreenLimit always is. */
  async isSystemDark(): Promise<boolean> {
    return (await native?.isSystemDark?.()) ?? true;
  },
  /** Asks Android to put a widget on the home screen; false when it can't (then: long-press the home screen). */
  async requestPinWidget(name: string): Promise<boolean> {
    return (await native?.requestPinWidget?.(name).catch(() => false)) ?? false;
  },
  /** When the next alarm goes off, or null when none is set (or unknown). */
  async getNextAlarm(): Promise<Date | null> {
    const ms = await native?.getNextAlarm?.().catch(() => null);
    return typeof ms === 'number' && ms > 0 ? new Date(ms) : null;
  },

  /** What the Focus tile in the quick settings shows, and what a tap starts. */
  async setFocusTile(s: { ready: boolean; endsAt: number | null; strict: boolean; minutes: number; packages: string[]; untilText: string }): Promise<void> {
    await native?.setFocusTile?.(s.ready, s.endsAt ?? 0, s.strict, s.minutes, s.packages, s.untilText);
  },
  /** The tap on the tile nobody handled yet: "start|<ends at, ms>", "stop" or null. */
  async takeFocusTile(): Promise<string | null> {
    return (await native?.takeFocusTile?.()) ?? null;
  },
  /** Android's own question to add the tile (13+); 'unsupported' where it can't ask. */
  async requestFocusTile(): Promise<'added' | 'no' | 'unsupported'> {
    return (await native?.requestFocusTile?.().catch(() => 'unsupported' as const)) ?? 'unsupported';
  },
  onFocusTile(listener: () => void): EventSubscription | null {
    return native?.addListener('onFocusTile', () => listener()) ?? null;
  },

  onForeground(listener: (e: ForegroundEvent) => void): EventSubscription | null {
    return native?.addListener('onForeground', (p) => listener(p as ForegroundEvent)) ?? null;
  },
  onBrowserUrl(listener: (e: BrowserUrlEvent) => void): EventSubscription | null {
    return native?.addListener('onBrowserUrl', (p) => listener(p as BrowserUrlEvent)) ?? null;
  },
  onPermissionChange(listener: (s: PermissionStatus) => void): EventSubscription | null {
    return native?.addListener('onPermissionChange', (p) => listener(p as PermissionStatus)) ?? null;
  },
};
