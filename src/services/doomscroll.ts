import { router } from 'expo-router';

import { getSetting, insertDoomscroll, updateDoomscroll } from '@/db/repositories';
import { dayKey } from '@/lib/day';
import {
  DIM_RAMP_MS,
  dimLevel,
  effectiveSettings,
  firstCheckAt,
  isLate,
  loopsFor,
  nextCheckAt,
  type DoomscrollSettings,
  type Mood,
} from '@/lib/doomscroll';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { isPremium } from '@/store/premium';
import { useSettings } from '@/store/settings';

/**
 * The Doomscroll limit at run time (the rules are in src/lib/doomscroll.ts).
 *
 * A stretch starts when the user is in a chosen app without a pause in the way
 * (opened in a grace window, or with "Open anyway"). An alarm on the native
 * side checks back after the limit; if the same app is still in front with the
 * screen on, the doomscroll pause opens over it. Leaving the app, opening
 * ScreenLimit or switching the screen off ends the stretch.
 */

type Stretch = {
  packageName: string;
  label: string;
  startedAt: number;
  /** Doomscroll pauses shown so far in this stretch. */
  pauses: number;
  /** The database row, made at the first pause: shorter stretches are not doomscrolling. */
  rowId: number | null;
  /** The scroll meter's total for this app when the stretch began. */
  meterStart: number;
  /** True while our own doomscroll pause is on screen. */
  showing: boolean;
};

let stretch: Stretch | null = null;

let queue: Promise<void> = Promise.resolve();
function inOrder<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function doomscrollSettings(): Promise<DoomscrollSettings> {
  return effectiveSettings(await getSetting<Partial<DoomscrollSettings> | null>('doomscroll', null), isPremium());
}

function isOn(): boolean {
  return useSettings.getState().isModuleOn('doomscroll');
}

async function metersNow(packageName: string): Promise<number> {
  try {
    return (await PauseLoopNative.getScrolledMeters(dayKey(new Date())))[packageName] ?? 0;
  } catch {
    return 0;
  }
}

async function end(now: number, outcome: 'stopped' | 'left'): Promise<void> {
  const s = stretch;
  if (!s) return;
  stretch = null;
  await PauseLoopNative.cancelDoomscrollCheck().catch(() => undefined);
  await PauseLoopNative.stopDim().catch(() => undefined);
  if (s.rowId !== null) {
    const meters = Math.max(0, (await metersNow(s.packageName)) - s.meterStart);
    await updateDoomscroll(s.rowId, { endedAt: now, outcome, meters: Math.round(meters) }).catch(() => undefined);
  }
}

/** The user is in a chosen app now. Staying in it keeps the same stretch. */
export function doomscrollStart(packageName: string, label: string, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    if (!isOn()) return;
    if (stretch?.packageName === packageName) return;
    await end(now, 'left');
    const settings = await doomscrollSettings();
    stretch = {
      packageName,
      label,
      startedAt: now,
      pauses: 0,
      rowId: null,
      meterStart: await metersNow(packageName),
      showing: false,
    };
    await PauseLoopNative.scheduleDoomscrollCheck(packageName, firstCheckAt(new Date(now), settings)).catch(
      () => undefined,
    );
  });
}

/**
 * Any app switch, or `null` for the screen going off and ScreenLimit itself
 * coming to the front (which is also where the doomscroll pause shows).
 */
export function doomscrollOnSwitch(packageName: string | null, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    const s = stretch;
    if (!s) return;
    if (s.showing) {
      // Our own pause is up: that is ScreenLimit in front, not a switch.
      if (packageName === null) return;
      // Back in the app without choosing: the same as "5 more minutes".
      if (packageName === s.packageName) {
        s.showing = false;
        await PauseLoopNative.scheduleDoomscrollCheck(s.packageName, nextCheckAt(new Date(now), await doomscrollSettings()));
        return;
      }
    }
    if (packageName !== s.packageName) await end(now, 'left');
  });
}

/**
 * The native check came due with the app still in front: show the doomscroll
 * pause. Returns false when there is no stretch for it (switched off, ended).
 */
export function doomscrollCheck(packageName: string, now = Date.now()): Promise<boolean> {
  return inOrder(async () => {
    const s = stretch;
    if (!isOn() || !s || s.packageName !== packageName || s.showing) return false;
    const loops = loopsFor(s.pauses);
    s.pauses += 1;
    s.showing = true;
    if (s.rowId === null) {
      s.rowId = await insertDoomscroll({ package: packageName, startedAt: s.startedAt }).catch(() => null);
    }
    if (s.rowId !== null) await updateDoomscroll(s.rowId, { pauses: s.pauses }).catch(() => undefined);

    const meters = Math.max(0, (await metersNow(packageName)) - s.meterStart);
    const settings = await doomscrollSettings();
    await PauseLoopNative.stopDim().catch(() => undefined);
    await PauseLoopNative.showPause(packageName, 'doomscroll').catch(() => false);
    router.push({
      pathname: '/pause/doomscroll',
      params: {
        package: packageName,
        label: s.label,
        minutes: String(Math.max(1, Math.round((now - s.startedAt) / 60_000))),
        loops: String(loops),
        meters: String(Math.round(meters)),
        late: isLate(new Date(now), settings) ? '1' : '0',
      },
    });
    return true;
  });
}

/**
 * The choice on the doomscroll pause. "Stop" ends the stretch; "5 more
 * minutes" schedules the next, longer pause and, with Premium, starts dimming.
 */
export function doomscrollChoice(choice: 'stop' | 'more', mood: Mood | null, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    const s = stretch;
    if (!s) return;
    if (mood && s.rowId !== null) await updateDoomscroll(s.rowId, { mood }).catch(() => undefined);
    if (choice === 'stop') {
      await end(now, 'stopped');
      return;
    }
    s.showing = false;
    const settings = await doomscrollSettings();
    await PauseLoopNative.scheduleDoomscrollCheck(s.packageName, nextCheckAt(new Date(now), settings)).catch(
      () => undefined,
    );
    if (settings.dim) {
      // Once our pause has gone and the app is back in front.
      const target = s.packageName;
      const level = dimLevel(new Date(now), settings);
      setTimeout(() => {
        if (stretch?.packageName === target && !stretch.showing) {
          void PauseLoopNative.startDim(target, DIM_RAMP_MS, level).catch(() => false);
        }
      }, 1500);
    }
  });
}

/** For "Delete everything" and switching the module off. */
export function doomscrollReset(): Promise<void> {
  return inOrder(async () => {
    stretch = null;
    await PauseLoopNative.cancelDoomscrollCheck().catch(() => undefined);
    await PauseLoopNative.stopDim().catch(() => undefined);
  });
}
