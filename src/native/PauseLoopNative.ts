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
   * 'timer' is the check that finds the app still in front when its time is (nearly) over;
   * 'widget' is a minute passing on the home screen while a "Shield up" runs.
   */
  source: 'accessibility' | 'usage-stats' | 'screen' | 'home' | 'timer' | 'widget';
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

/** What the notification behind the number says, and the name of its channel in Android's settings. */
export type TurnClockWords = { title: string; text: string; /** Behind the number, where Android makes a chip of it. */ unit: string; channel: string };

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
  hasPendingPause?(): Promise<boolean>;
  setWatchedPackages(packages: string[]): Promise<void>;
  // Optional: a build from before them has none.
  setWakeRules?(rules: string[]): Promise<void>;
  setQuietUntil?(packageName: string, untilMs: number): Promise<void>;
  setGuardRules?(rules: string[]): Promise<void>;
  setContentReadingPackages(packages: string[]): Promise<void>;
  scheduleDeepPause(id: string, startMs: number, endMs: number): Promise<void>;
  cancelDeepPause(id: string): Promise<void>;
  scheduleCheck(packageName: string, atMs: number): Promise<void>;
  cancelCheck(): Promise<void>;
  // Optional: a build from before it has none.
  showTurnClock?(packageName: string, untilMs: number, words: TurnClockWords): Promise<void>;
  hideTurnClock?(): Promise<void>;
  getOemName(): Promise<string>;
  isSystemDark?(): Promise<boolean>;
  // Optional: a build from before it has none.
  getNextAlarm?(): Promise<number | null>;
  requestPinWidget?(name: string): Promise<boolean>;
  setWidgetClock?(untilMs: number): Promise<void>;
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
  /** When a watched app may bring Turtle Mode up while its JavaScript is not running (src/lib/wakeRules.ts). */
  async setWakeRules(rules: string[]): Promise<void> {
    await native?.setWakeRules?.(rules);
  },
  /** The user was let into this app until then: the native side must not come forward. */
  async setQuietUntil(packageName: string, until: Date): Promise<void> {
    await native?.setQuietUntil?.(packageName, until.getTime());
  },
  /** Gambling and adult site rules (src/lib/siteCategories.ts), for when Turtle Mode is not running. */
  async setGuardRules(rules: string[]): Promise<void> {
    await native?.setGuardRules?.(rules);
  },
  async consumePendingPause(): Promise<string | null> {
    return (await native?.consumePendingPause()) ?? null;
  },
  /** Android started Turtle Mode for an app that was opened, and it is waiting for its shield. */
  async hasPendingPause(): Promise<boolean> {
    return (await native?.hasPendingPause?.()) ?? false;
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
  /** Report `packageName` again at `at`, if it is still in front then. There is one such check at a time. */
  async scheduleCheck(packageName: string, at: Date): Promise<void> {
    await native?.scheduleCheck(packageName, at.getTime());
  },
  async cancelCheck(): Promise<void> {
    await native?.cancelCheck();
  },
  /** The minutes left, next to the phone's clock, while `packageName` is in front (TurnClock.kt). */
  async showTurnClock(packageName: string, until: Date, words: TurnClockWords): Promise<void> {
    await native?.showTurnClock?.(packageName, until.getTime(), words);
  },
  async hideTurnClock(): Promise<void> {
    await native?.hideTurnClock?.();
  },
  /** The phone's own dark mode; the app itself is always dark. */
  async isSystemDark(): Promise<boolean> {
    return (await native?.isSystemDark?.()) ?? true;
  },
  async getOemName(): Promise<string> {
    return (await native?.getOemName()) ?? 'unknown';
  },
  /** Asks Android to put a widget on the home screen; false when it can't (then: long-press the home screen). */
  async requestPinWidget(name: string): Promise<boolean> {
    return (await native?.requestPinWidget?.(name).catch(() => false)) ?? false;
  },
  /** Report every minute on the home screen until then, for the bar of a running Focus on the widget; null stops it. */
  async setWidgetClock(until: Date | null): Promise<void> {
    await native?.setWidgetClock?.(until?.getTime() ?? 0);
  },
  /** When the next alarm goes off, or null when none is set (or unknown). */
  async getNextAlarm(): Promise<Date | null> {
    const ms = await native?.getNextAlarm?.().catch(() => null);
    return typeof ms === 'number' && ms > 0 ? new Date(ms) : null;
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
