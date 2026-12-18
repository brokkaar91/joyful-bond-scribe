import { router } from 'expo-router';

import { getSetting, insertDoomscroll, updateDoomscroll } from '@/db/repositories';
import { dayKey } from '@/lib/day';
import {
  DIM_RAMP_MS,
  continueRun,
  dimLevel,
  effectiveSettings,
  isLate,
  loopsFor,
  nextSampleAt,
  sampleRun,
  startRun,
  type DoomscrollSettings,
  type Mood,
  type ScrollRun,
} from '@/lib/doomscroll';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { earliest } from '@/lib/limits';
import { limitEndsAtFor } from '@/services/limits';
import { cancelCheckIn } from '@/services/nudges';
import { usePermissions } from '@/store/permissions';
import { isPremium } from '@/store/premium';
import { useSettings } from '@/store/settings';

/**
 * The Doomscroll limit at run time (the rules are in src/lib/doomscroll.ts).
 *
 * A stretch starts when the user is in a chosen app without a pause in the way
 * (opened in a grace window, or with "Open anyway"). An alarm on the native
 * side checks back while the same app is in front with the screen on. With the
 * scroll meter it samples every few minutes, so only real scrolling counts (a
 * podcast or a long video on YouTube does not); without it, at the limit. Once
 * the limit is reached, the doomscroll pause opens over the app. Leaving the
 * app, opening ScreenLimit or switching the screen off ends the stretch.
 */

type Stretch = {
  packageName: string;
  label: string;
  /** Unbroken scrolling so far: when it began, the last sample, "5 more minutes". */
  run: ScrollRun;
  /** Doomscroll pauses shown so far in this run of scrolling. */
  pauses: number;
  /** The database row, made at the first pause: shorter stretches are not doomscrolling. */
  rowId: number | null;
  /** True while our own doomscroll pause is on screen. */
  showing: boolean;
  /** When the app's App limit or Daily limit runs out in this stretch, if it does. */
  limitAt: number | null;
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

/** The scroll meter needs the accessibility service, and a build that has it. */
function measured(): boolean {
  const p = usePermissions.getState();
  return PauseLoopNative.hasScrollMeter() && p.accessibility && p.serviceHealthy;
}

/** The next wake-up: a Scroll limit sample, the limit running out, or `at` if given. */
async function scheduleNext(s: Stretch, now: number, settings: DoomscrollSettings, at?: number): Promise<void> {
  const next = earliest(at ?? (isOn() ? nextSampleAt(s.run, now, settings, measured()) : null), s.limitAt);
  if (next === null) return;
  await PauseLoopNative.scheduleDoomscrollCheck(s.packageName, new Date(next)).catch(() => undefined);
}

/** Close the database row of a run that reached the limit. */
async function closeRow(s: Stretch, now: number, outcome: 'stopped' | 'left'): Promise<void> {
  if (s.rowId === null) return;
  const meters = Math.max(0, (await metersNow(s.packageName)) - s.run.sinceMeters);
  await updateDoomscroll(s.rowId, { endedAt: now, outcome, meters: Math.round(meters) }).catch(() => undefined);
  s.rowId = null;
}

async function end(now: number, outcome: 'stopped' | 'left'): Promise<void> {
  const s = stretch;
  if (!s) return;
  stretch = null;
  await PauseLoopNative.cancelDoomscrollCheck().catch(() => undefined);
  await PauseLoopNative.stopDim().catch(() => undefined);
  await closeRow(s, now, outcome);
}

/** The user is in a chosen app now. Staying in it keeps the same stretch. */
export function doomscrollStart(packageName: string, label: string, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    if (stretch?.packageName === packageName) return;
    // Watched for the Scroll limit, or for a limit that runs out while the app is open.
    const limitAt = await limitEndsAtFor(packageName, now);
    if (!isOn() && limitAt === null) return;
    await end(now, 'left');
    const settings = await doomscrollSettings();
    const s: Stretch = {
      packageName,
      label,
      run: startRun(now, await metersNow(packageName)),
      pauses: 0,
      rowId: null,
      showing: false,
      limitAt,
    };
    stretch = s;
    await scheduleNext(s, now, settings);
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
        s.run = continueRun(s.run, now, await metersNow(s.packageName));
        await scheduleNext(s, now, await doomscrollSettings());
        return;
      }
    }
    if (packageName !== s.packageName) await end(now, 'left');
  });
}

/**
 * "5 more minutes" also opens a grace window, ending when the next check is
 * due; a window ending within this much is not a reason to wait.
 */
const GRACE_SLACK_MS = 60_000;

/**
 * The check came due while another pause of ours was up (the Feed filter, say):
 * try again a minute later, instead of letting the stretch go unwatched.
 */
export function doomscrollLater(packageName: string, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    const s = stretch;
    if (!isOn() || !s || s.packageName !== packageName || s.showing) return;
    await PauseLoopNative.scheduleDoomscrollCheck(packageName, new Date(now + 60_000)).catch(() => undefined);
  });
}

/**
 * The native check came due with the app still in front. With the scroll
 * meter, a sample: still scrolling, and long enough? Then (or at the limit,
 * without the meter) the doomscroll pause opens. Returns true when it did.
 * `graceUntil`: when the app's "Open for N min" window ends, if one runs.
 */
export function doomscrollCheck(packageName: string, now = Date.now(), graceUntil = 0): Promise<boolean | 'limit'> {
  return inOrder(async (): Promise<boolean | 'limit'> => {
    const s = stretch;
    if (!s || s.packageName !== packageName || s.showing) return false;
    const settings = await doomscrollSettings();
    // A limit goes before a pause (Geoff, 2026-12-18): the App limit or Daily
    // limit ran out while the app was open, so the longer pause comes now, even
    // inside a chosen "Open for …" time. The watcher shows it.
    if (s.limitAt !== null && now >= s.limitAt - 30_000) {
      s.limitAt = null;
      return 'limit';
    }
    if (!isOn()) {
      await scheduleNext(s, now, settings);
      return false;
    }
    // The user chose "Open for 10 min": that time is theirs. Those choices never
    // go past the Scroll limit, so the limit comes right at the end of it, just
    // before the check-in would, and takes its place (one moment, not two).
    if (graceUntil - now > GRACE_SLACK_MS) {
      await scheduleNext(s, now, settings, graceUntil - 30_000);
      return false;
    }
    const meters = measured() ? await metersNow(packageName) : null;
    const sample = sampleRun(s.run, now, meters, settings);
    s.run = sample.run;

    if (!sample.due) {
      if (s.run.since === null) {
        // Watching or listening, not scrolling: the stretch starts over.
        await PauseLoopNative.stopDim().catch(() => undefined);
        await closeRow(s, now, 'left');
        s.pauses = 0;
      }
      await scheduleNext(s, now, settings);
      return false;
    }

    const since = s.run.since ?? now;
    const loops = loopsFor(s.pauses);
    s.pauses += 1;
    s.showing = true;
    if (s.rowId === null) {
      s.rowId = await insertDoomscroll({ package: packageName, startedAt: since }).catch(() => null);
    }
    if (s.rowId !== null) await updateDoomscroll(s.rowId, { pauses: s.pauses }).catch(() => undefined);

    const scrolled = meters === null ? 0 : Math.max(0, meters - s.run.sinceMeters);
    await PauseLoopNative.stopDim().catch(() => undefined);
    // The pause takes the place of the "Still in …?" check-in, if one is waiting.
    await cancelCheckIn(packageName, now);
    await PauseLoopNative.showPause(packageName, 'doomscroll').catch(() => false);
    router.push({
      pathname: '/pause/doomscroll',
      params: {
        package: packageName,
        label: s.label,
        minutes: String(Math.max(1, Math.round((now - since) / 60_000))),
        loops: String(loops),
        meters: String(Math.round(scrolled)),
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
    s.run = continueRun(s.run, now, await metersNow(s.packageName));
    await scheduleNext(s, now, settings);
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
