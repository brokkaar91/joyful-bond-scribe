import { QUIET_AFTER_PAUSE_MS, SAME_VISIT_MS } from '@/config/constants';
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
  resumeRun,
  sampleRun,
  startRun,
  type DoomscrollSettings,
  type Mood,
  type ScrollRun,
} from '@/lib/doomscroll';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { earliest } from '@/lib/limits';
import type { Stop } from '@/lib/nextStop';
import { nextStopFor } from '@/services/limits';
import { usePause } from '@/store/pause';
import { usePermissions } from '@/store/permissions';
import { useSettings } from '@/store/settings';

/**
 * The Scroll limit at run time (the rules are in src/lib/doomscroll.ts), and
 * with it everything that can still happen while an app is open: a block that
 * begins, the ten minutes inside a block that end, a limit that runs out.
 *
 * A stretch starts when the user is in an app without a pause in the way. A
 * timer on the native side checks back while the same app is in front with the
 * screen on. With the scroll meter it samples every few minutes, so only real
 * scrolling counts (a podcast or a long video does not); without it, at the
 * limit. This only says what is due; the foreground watcher shows it. Leaving
 * the app, opening ScreenLimit or switching the screen off ends the stretch,
 * unless the user is back within a minute (SAME_VISIT_MS): a short hop is not
 * a break, or hopping out every 14 minutes would keep the limit away for good.
 */

type Stretch = {
  packageName: string;
  label: string;
  /** A chosen app, where the Scroll limit counts. Other apps are only watched for a block that begins. */
  chosen: boolean;
  /** Unbroken scrolling so far: when it began, the last sample, "5 more minutes". */
  run: ScrollRun;
  /** Scroll limit pauses shown so far in this run of scrolling. */
  pauses: number;
  /** The database row, made at the first pause: shorter stretches are not doomscrolling. */
  rowId: number | null;
  /** True while our own Scroll limit pause is on screen. */
  showing: boolean;
  /** The next thing that has to happen in this app whatever the thumb does. */
  stop: Stop | null;
  /** Until when no limit may bring a pause of its own: the last one was only just there. */
  quietUntil: number;
};

let stretch: Stretch | null = null;
/** The stretch the user just left, for coming back to it within a minute. */
let left: { stretch: Stretch; at: number } | null = null;

/** What is due in the app that is open: the Scroll limit pause, or a limit or block to decide on. */
export type Due =
  | { why: 'limit' | 'block' }
  | { why: 'scroll'; label: string; minutes: number; loops: number; meters: number; late: boolean };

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
  return effectiveSettings(await getSetting<Partial<DoomscrollSettings> | null>('doomscroll', null));
}

/**
 * Whether "5 more minutes" will slowly dim the screen, so the pause can say it
 * beforehand: nobody should wonder what is wrong with their phone. Only the
 * accessibility service can dim.
 */
export async function willDim(): Promise<boolean> {
  const [settings, phone] = await Promise.all([doomscrollSettings(), PauseLoopNative.getPermissionStatus()]);
  return settings.dim && phone.accessibility;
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

/** The next wake-up: a Scroll limit sample, or the next stop, whichever comes first. */
async function scheduleNext(s: Stretch, now: number, settings: DoomscrollSettings): Promise<void> {
  const sample = s.chosen && isOn() ? nextSampleAt(s.run, now, settings, measured()) : null;
  const next = earliest(sample, s.stop?.at);
  if (next === null) return;
  await PauseLoopNative.scheduleDoomscrollCheck(s.packageName, new Date(Math.max(next, now + 1000))).catch(() => undefined);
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

/**
 * The user is in this app now, without a pause in the way. Still the same
 * stretch when they never left it, or were back within a minute; what comes
 * next (a block, a limit) is looked up again either way. `afterPause`: they
 * come straight from a pause of ours, so no limit follows right on it.
 */
export function doomscrollStart(packageName: string, label: string, chosen = true, afterPause = false, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    const same = stretch?.packageName === packageName ? stretch : null;
    const back = !same && left?.stretch.packageName === packageName && now - left.at < SAME_VISIT_MS ? left.stretch : null;
    const visit = same ?? back;
    const quietUntil = afterPause ? now + QUIET_AFTER_PAUSE_MS : (visit?.quietUntil ?? 0);
    const stop = await nextStopFor(packageName, now, { quietUntil, before: visit?.stop ?? null });
    if (same) {
      same.stop = stop;
      same.chosen = chosen;
      same.quietUntil = quietUntil;
      await scheduleNext(same, now, await doomscrollSettings());
      return;
    }
    await end(now, 'left');
    left = null;
    if (!(chosen && isOn()) && stop === null) return;
    const settings = await doomscrollSettings();
    const meters = await metersNow(packageName);
    const s: Stretch = back
      ? { ...back, label, chosen, stop, quietUntil, showing: false, run: resumeRun(back.run, now, meters) }
      : { packageName, label, chosen, run: startRun(now, meters), pauses: 0, rowId: null, showing: false, stop, quietUntil };
    stretch = s;
    await scheduleNext(s, now, settings);
  });
}

/**
 * Any app switch, or `null` for the home screen, the screen going off and
 * ScreenLimit itself coming to the front. Our own Scroll limit pause is
 * ScreenLimit in front too, and does not end the stretch it is about.
 */
export function doomscrollOnSwitch(packageName: string | null, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    const s = stretch;
    if (!s || packageName === s.packageName || (s.showing && packageName === null)) return;
    // The row is closed now, but kept: coming back within a minute goes on in it.
    const rowId = s.rowId;
    await end(now, 'left');
    left = { stretch: { ...s, rowId }, at: now };
  });
}

/** A pause of ours came up in this app, or the Scroll limit pause was left without a choice: the stretch is over for good. */
export function doomscrollEnd(now = Date.now()): Promise<void> {
  return inOrder(async () => {
    await end(now, 'left');
    left = null;
  });
}

/**
 * The check came due while another pause of ours was up (a block screen, say):
 * try again a minute later, instead of letting the app go unwatched.
 */
export function doomscrollLater(packageName: string, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    const s = stretch;
    if (!s || s.packageName !== packageName || s.showing) return;
    await PauseLoopNative.scheduleDoomscrollCheck(packageName, new Date(now + 60_000)).catch(() => undefined);
  });
}

/**
 * The native check came due with the app still in front. First the next stop: a
 * block that begins or a limit that runs out goes before the Scroll limit
 * (Geoff, 2026-12-18). Then a sample of the scrolling: long enough, and still
 * going? Null when nothing is due; the next check is then planned already.
 */
export function doomscrollCheck(packageName: string, now = Date.now()): Promise<Due | null> {
  return inOrder(async (): Promise<Due | null> => {
    const s = stretch;
    if (!s || s.packageName !== packageName || s.showing) return null;
    const settings = await doomscrollSettings();
    // Minutes are counted whole, so a limit may be called half a minute early.
    if (s.stop && now >= s.stop.at - (s.stop.why === 'limit' ? 30_000 : 0)) {
      const why = s.stop.why;
      s.stop = null;
      return { why };
    }
    if (!s.chosen || !isOn()) {
      await scheduleNext(s, now, settings);
      return null;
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
      return null;
    }

    const since = s.run.since ?? now;
    const loops = loopsFor(s.pauses);
    s.pauses += 1;
    s.showing = true;
    if (s.rowId === null) {
      s.rowId = await insertDoomscroll({ package: packageName, startedAt: since }).catch(() => null);
    }
    if (s.rowId !== null) await updateDoomscroll(s.rowId, { pauses: s.pauses }).catch(() => undefined);
    await PauseLoopNative.stopDim().catch(() => undefined);
    return {
      why: 'scroll',
      label: s.label,
      minutes: Math.max(1, Math.round((now - since) / 60_000)),
      loops,
      meters: Math.round(meters === null ? 0 : Math.max(0, meters - s.run.sinceMeters)),
      late: isLate(new Date(now), settings),
    };
  });
}

/**
 * The choice on the doomscroll pause. "Stop" ends the stretch; "5 more
 * minutes" schedules the next, longer pause and, unless it is switched off,
 * starts dimming the screen (willDim tells the pause to say so first).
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
    // Not in the ten minutes of the emergency open: that is no time to go dark.
    if (settings.dim && (usePause.getState().unlockedUntilFor(s.packageName)?.getTime() ?? 0) <= now) {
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
    left = null;
    await PauseLoopNative.cancelDoomscrollCheck().catch(() => undefined);
    await PauseLoopNative.stopDim().catch(() => undefined);
  });
}
