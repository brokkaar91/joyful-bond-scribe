import { requireNativeModule, type EventSubscription } from 'expo-modules-core';

import { idForIphone, nameOnIphone } from '@/data/iphoneApps';
import type { IphonePlan } from '@/lib/iphonePlan';
import type { HourOfUse } from '@/lib/iphoneUsage';
import type { ShieldLine } from '@/lib/shieldLog';

/**
 * TypeScript face of modules/screentime-native (iPhone). Only imported by .ios
 * files: the Android app has neither. Apps go by our own ids here
 * (src/data/iphoneApps.ts); this is the one place that translates.
 */

/**
 * What the user allowed. 'data' also shares minutes and app names, which Apple
 * only does in the EU; with 'approved' an app can be covered, but iOS keeps its
 * name and its minutes to itself.
 */
export type ScreenTimePermission = 'data' | 'approved' | 'denied' | 'notDetermined';

/** `name` is null while iOS does not tell it and we do not know it. A `lost` app iOS can no longer cover. */
export type PhoneApp = { id: string; name: string | null; lost: boolean };

/** The shield whose button opened ScreenLimit, and what it was about. */
export type Asked = {
  id: string;
  cover: 'pause' | 'limit' | 'think' | 'block' | 'strict' | 'scroll' | 'unknown';
  at: number;
  /** The Scroll limit: how long it has been. */
  minutes?: number;
};

type AppLine = { id: string; name?: string; lost?: string };

type NativeShape = {
  getPermission(): ScreenTimePermission;
  askPermission(): Promise<{ status: ScreenTimePermission; error?: string }>;
  setPlan(json: string): Promise<void>;
  openApp(id: string): Promise<void>;
  moreTime(id: string): Promise<void>;
  stopScrolling(id: string): Promise<void>;
  takeAsked(): Promise<Asked | null>;
  takeLog(): Promise<ShieldLine[]>;
  getState(): Promise<string>;
  getApps(): Promise<AppLine[]>;
  pickApps(chosen: string[], words: { title: string; done: string; cancel: string; footer?: string }): Promise<string[] | null>;
  getInstalledApps(): Promise<AppLine[]>;
  getUsage(from: number, to: number): Promise<(HourOfUse & { name?: string })[]>;
  refreshApps(): Promise<void>;
  addListener(event: 'onPermission', listener: (e: { status: ScreenTimePermission }) => void): EventSubscription;
};

const native = requireNativeModule<NativeShape>('ScreenTimeNative');

/** Our id → the iPhone's, for the apps this phone has shown us. */
const iphoneIds = new Map<string, string>();

function ours(lines: AppLine[]): PhoneApp[] {
  return lines.map((a) => {
    const id = idForIphone(a.id);
    iphoneIds.set(id, a.id);
    return { id, name: a.name ?? nameOnIphone(id), lost: a.lost !== undefined };
  });
}

let known: Promise<PhoneApp[]> | null = null;

/** The apps iOS lets us cover: chosen in Apple's list, or shared with their names. */
function apps(): Promise<PhoneApp[]> {
  known ??= native.getApps().then(ours, () => {
    known = null;
    return [];
  });
  return known;
}

async function theirs(id: string): Promise<string> {
  await apps();
  return iphoneIds.get(id) ?? id;
}

export const ScreenTime = {
  permission: (): ScreenTimePermission => native.getPermission(),
  askPermission: () => native.askPermission(),
  onPermission: (listener: (status: ScreenTimePermission) => void) =>
    native.addListener('onPermission', (e) => listener(e.status)),

  async setPlan(plan: IphonePlan): Promise<void> {
    await apps();
    const all = (ids: string[]) => ids.map((id) => iphoneIds.get(id) ?? id);
    await native.setPlan(
      JSON.stringify({
        ...plan,
        apps: plan.apps.map((a) => ({ ...a, id: iphoneIds.get(a.id) ?? a.id })),
        blocks: plan.blocks.map((b) => ({ ...b, apps: all(b.apps) })),
        limits: plan.limits.map((l) => ({ ...l, apps: all(l.apps) })),
      }),
    );
    // Only now it shows whether iOS can cover them all.
    known = null;
  },
  openApp: async (id: string) => native.openApp(await theirs(id)),
  moreTime: async (id: string) => native.moreTime(await theirs(id)),
  stopScrolling: async (id: string) => native.stopScrolling(await theirs(id)),
  async takeAsked(): Promise<Asked | null> {
    const asked = await native.takeAsked();
    return asked && { ...asked, id: idForIphone(asked.id) };
  },
  takeLog: async () => (await native.takeLog()).map((line) => ({ ...line, id: idForIphone(line.id) })),
  /** What the native side thinks, to look at on a real iPhone. */
  state: () => native.getState(),

  apps,
  /** The iPhone's own id for an app, once `apps` has answered. */
  nativeId: (id: string): string => iphoneIds.get(id) ?? id,
  /** Every app on this iPhone; only with 'data'. */
  async installedApps(): Promise<PhoneApp[]> {
    const found = ours(await native.getInstalledApps());
    known = null;
    return found;
  },
  /** Apple's own list of apps. Resolves with everything chosen now, or null when the user canceled. */
  async pickApps(chosen: string[], words: { title: string; done: string; cancel: string; footer?: string }): Promise<string[] | null> {
    const picked = await native.pickApps(await Promise.all(chosen.map(theirs)), words);
    known = null;
    await apps();
    return picked && picked.map(idForIphone);
  },
  usage: async (from: Date, to: Date): Promise<HourOfUse[]> =>
    (await native.getUsage(from.getTime(), to.getTime())).map(({ id, start, ms }) => ({ id: idForIphone(id), start, ms })),
  /** iOS may change how it names a chosen app; this keeps up. */
  async refreshApps(): Promise<void> {
    await native.refreshApps();
    known = null;
  },
};
