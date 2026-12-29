import { activeDeepPauseSessions, deleteDeepPauseSession, getSetting, listDeepPauseSchedules, setSetting } from '@/db/repositories';
import { FIRST_DEAL, dealNow, newDayAt, passShield, suggestDeal, type AppToday, type Deal, type DealMoment } from '@/lib/deal';
import { isSessionActive } from '@/lib/deepPause';
import { isDoneForToday } from '@/lib/doneForToday';
import { closesNext, quietOf, type Closings, type Skips } from '@/lib/plan';
import { foregroundIntervals } from '@/lib/usage';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { emergencyBack } from '@/services/emergency';
import { hideLastMinute, showLastMinute } from '@/services/notifications';
import { hideTurnClock, showTurnClock } from '@/services/turnClock';
import { dealOf, othersOf, recordOf, sinceOf, useDeal } from '@/store/deal';
import { usePause } from '@/store/pause';
import { useSettings } from '@/store/settings';

/**
 * The agreement at run time. What the sentence says about an app at this moment
 * (`dealStateOf`), the time in it that counts, and the timer that brings the
 * shield back. When it comes up is for the foreground watcher.
 */

/** What closes apps next to the agreement, read from disk: the widget starts "Shield up" without the app. */
export async function closings(now = new Date()): Promise<Closings> {
  const [sessions, plans, skips] = await Promise.all([activeDeepPauseSessions(now), listDeepPauseSchedules(), getSetting<Skips>('planSkips', {})]);
  return { sessions, plans, skips };
}

/** What holds for this app now. Null: it is not in the agreement. */
export function momentOf(packageName: string, closed: Closings, now: Date, s = useDeal.getState()): DealMoment | null {
  const deal = dealOf(s, packageName, now);
  if (!deal) return null;
  const app: AppToday = { pkg: packageName, deal, record: recordOf(s, packageName, now), others: othersOf(s, packageName, now), since: sinceOf(s, packageName, now) };
  const done = closed.sessions.find((x) => isDoneForToday(x) && x.packages.includes(packageName) && isSessionActive(x, now));
  const state = dealNow({
    ...app,
    quiet: quietOf(packageName, closed, now),
    closesNext: closesNext(packageName, closed, now),
    doneUntil: done?.endsAt ?? null,
    unlockedUntil: usePause.getState().unlockedUntilFor(packageName)?.getTime() ?? null,
    now,
  });
  return { ...app, state };
}

export async function dealStateOf(packageName: string, now = new Date()): Promise<DealMoment | null> {
  await useDeal.getState().load();
  return momentOf(packageName, await closings(now), now);
}

/** When "Done for today" was tapped for this app, while it holds. */
export async function doneSince(packageName: string): Promise<number | undefined> {
  return (await activeDeepPauseSessions()).find((s) => isDoneForToday(s) && s.packages.includes(packageName))?.startedAt;
}

/** While Turtle Mode is not running, Android wakes it for this app only once its time is over. */
async function tellNative(packageName: string, moment: DealMoment | null): Promise<void> {
  const until = moment?.state.kind === 'open' ? moment.state.until : 0;
  await PauseLoopNative.setQuietUntil(packageName, new Date(until)).catch(() => undefined);
}

// ------------------------------------------------------------------ while they are in the app

/** The message comes this long before the shield does … */
const LAST_MINUTE_MS = 60_000;
/** … and not right after they opened the app. */
const TOO_SOON_MS = 2 * 60_000;

/** Which app the timer is for: raised with every app that is opened or left. */
let watch = 0;
/** The app they are in now, without a shield over it. */
let inFront: { packageName: string; label: string } | null = null;
/** When the timer should go off, until it does. */
let due: number | null = null;
/** Some phones hold a timer back to save battery. This much later it is not coming any more. */
const MISSED_MS = 5_000;

/** Whether the timer should have gone off by now. Asked while they move around in the app; true once. */
export function timerMissed(at: number): boolean {
  if (due === null || at < due + MISSED_MS) return false;
  due = null;
  return true;
}

/** The timer went off. */
export function timerCame(): void {
  due = null;
}

/**
 * The user is in this app now, so its time counts from here (not the minutes of
 * the emergency open). The timer goes off a minute before the shield is due, for
 * the message, and then at that moment itself. Until then the minutes that are
 * left stand next to the phone's clock. Anything that closed it meanwhile, a
 * "Shield up" from the widget say, comes at once.
 */
export async function watchDeal(app: { packageName: string; label: string }, now = new Date()): Promise<void> {
  const { packageName } = app;
  const mine = ++watch;
  inFront = app;
  due = null;
  await useDeal.getState().load();
  // Left again before that was read: nobody is in it any more.
  if (mine !== watch) return;
  if ((usePause.getState().unlockedUntilFor(packageName)?.getTime() ?? 0) <= now.getTime()) await useDeal.getState().enter(packageName, now);
  const moment = await dealStateOf(packageName, now);
  await tellNative(packageName, moment);
  // There is one timer: another app opened meanwhile, or this one was left.
  if (!moment || mine !== watch) return;
  const at = now.getTime();
  const end = moment.state.kind === 'open' ? moment.state.until : at + 1000;
  const { headsUp, turnClock } = useSettings.getState();
  const first = Math.max(headsUp && end - at > TOO_SOON_MS ? end - LAST_MINUTE_MS : end, at + 1000);
  // At six a new day begins, with new minutes: then this is worked out again.
  due = Math.min(first, newDayAt(now).getTime());
  await Promise.all([
    PauseLoopNative.scheduleCheck(packageName, new Date(due)).catch(() => undefined),
    turnClock && moment.state.kind === 'open' ? showTurnClock(app, moment, now) : hideTurnClock(),
  ]);
}

/** The timer went off and the app is still open: a minute to round off. Not when there turned out to be more time (a new day at 06:00). */
export async function lastMinute(label: string, until: number, now = Date.now()): Promise<void> {
  if (useSettings.getState().headsUp && until - now < 1.5 * LAST_MINUTE_MS) await showLastMinute(label);
}

/** They left the app, or a shield came over it: the time stands still. */
export async function stopDealWatch(left?: { packageName: string; at: number }): Promise<void> {
  watch += 1;
  inFront = null;
  due = null;
  if (left) {
    await useDeal.getState().leave(left.packageName, left.at);
    // Back within a minute brings up nothing, also while Turtle Mode is not running.
    await tellNative(left.packageName, await dealStateOf(left.packageName, new Date(left.at)));
  }
  await Promise.all([PauseLoopNative.cancelCheck().catch(() => undefined), hideLastMinute(), hideTurnClock()]);
}

/**
 * They chose the app on its shield. False when there was nothing to choose: a
 * hand-made link to the shield must not open anything.
 */
export async function openFromShield(packageName: string, now = new Date()): Promise<boolean> {
  const moment = await dealStateOf(packageName, now);
  if (moment?.state.kind !== 'ask' && moment?.state.kind !== 'extra') return false;
  await useDeal.getState().record(packageName, passShield(moment, moment.state, now), now);
  await tellNative(packageName, await dealStateOf(packageName, now));
  return true;
}

/**
 * Android closed Turtle Mode while someone was in an app. How long they really
 * were in it, and until when, comes from Android's own log; without that it is
 * the most it can have been before the shield was due.
 */
export async function settleVisit(now = new Date()): Promise<void> {
  await useDeal.getState().load();
  const s = useDeal.getState();
  if (!s.visit) return;
  const { pkg, since } = s.visit;
  // It belongs to the day it began on: after a night the new day starts clean.
  const until = Math.min(now.getTime(), newDayAt(new Date(since)).getTime() - 1);
  try {
    // From well before it: the app was open already when they passed its shield.
    const from = since - 6 * 60 * 60_000;
    const { events, ignored } = await PauseLoopNative.getUsageEvents(new Date(from), now);
    const seen = foregroundIntervals(events, from, until, ignored).filter((i) => i.pkg === pkg && i.end > since);
    // Together with the times they came back since.
    if (events.length > 0) return await s.leave(pkg, Math.max(since, ...seen.map((i) => i.end)), seen.reduce((ms, i) => ms + i.end - Math.max(i.start, since), 0));
  } catch {
    // No usage access: the most it can have been.
  }
  await s.leave(pkg, until);
}

/**
 * The sentence or a set time changed: what Android was told about these apps may
 * not hold any more, and neither may the timer of the one that is open now
 * (next to Turtle Mode, on a split screen).
 */
export async function dealsChanged(packages = Object.keys(useDeal.getState().apps)): Promise<void> {
  for (const p of packages) await tellNative(p, await dealStateOf(p));
  if (inFront && packages.includes(inFront.packageName)) await watchDeal(inFront);
}

/** What an agreement starts with for who never made one: half of what these apps take now. */
export function firstDeal(packages: string[]): Deal {
  const usual = useSettings.getState().baseline?.perAppDailyMinutes ?? {};
  return suggestDeal(packages.reduce((sum, p) => sum + (usual[p] ?? 0), 0), FIRST_DEAL.from);
}

/** Only the test app ("Test: a new day"): the minutes, "Done for today" and the emergency open are back. */
export async function startDayOver(now = new Date()): Promise<void> {
  await useDeal.getState().startDayOver(now);
  for (const s of await activeDeepPauseSessions()) if (isDoneForToday(s)) await deleteDeepPauseSession(s.id);
  await emergencyBack();
  await setSetting('planSkips', {});
  await usePause.getState().endUnlocks();
  await dealsChanged();
}
