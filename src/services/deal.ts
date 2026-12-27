import { activeDeepPauseSessions, deleteDeepPauseSession, getSetting, listDeepPauseSchedules, setSetting } from '@/db/repositories';
import { FIRST_DEAL, dealNow, leaveTurn, resumeTurn, suggestDeal, takeTurn, type Deal, type DealMoment } from '@/lib/deal';
import { isSessionActive } from '@/lib/deepPause';
import { isDoneForToday } from '@/lib/doneForToday';
import { closesNext, quietOf, type Closings, type Skips } from '@/lib/plan';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { emergencyBack } from '@/services/emergency';
import { hideLastMinute, showLastMinute } from '@/services/notifications';
import { hideTurnClock, showTurnClock } from '@/services/turnClock';
import { dealOf, recordOf, useDeal } from '@/store/deal';
import { usePause } from '@/store/pause';
import { useSettings } from '@/store/settings';

/**
 * One agreement per app, at run time. What the sentence says about this moment
 * (`dealStateOf`), a turn that starts, and the timer that brings the shield
 * back when it is over. When it comes up is for the foreground watcher.
 */

/** What closes apps next to their agreements, read from disk: the widget starts "Quiet time" without the app. */
export async function closings(now = new Date()): Promise<Closings> {
  const [sessions, plans, skips] = await Promise.all([activeDeepPauseSessions(now), listDeepPauseSchedules(), getSetting<Skips>('planSkips', {})]);
  return { sessions, plans, skips };
}

/** What holds for this app now. Null: it has no agreement. */
export function momentOf(packageName: string, closed: Closings, now: Date, s = useDeal.getState()): DealMoment | null {
  const deal = dealOf(s, packageName, now);
  if (!deal) return null;
  const record = recordOf(s, packageName, now);
  const done = closed.sessions.find((x) => isDoneForToday(x) && x.packages.includes(packageName) && isSessionActive(x, now));
  const state = dealNow({
    deal,
    record,
    quiet: quietOf(packageName, closed, now),
    closesNext: closesNext(packageName, closed, now),
    doneUntil: done?.endsAt ?? null,
    unlockedUntil: usePause.getState().unlockedUntilFor(packageName)?.getTime() ?? null,
    now,
  });
  return { deal, record, state };
}

export async function dealStateOf(packageName: string, now = new Date()): Promise<DealMoment | null> {
  await useDeal.getState().load();
  return momentOf(packageName, await closings(now), now);
}

/** When "Done for today" was tapped for this app, while it holds. */
export async function doneSince(packageName: string): Promise<number | undefined> {
  return (await activeDeepPauseSessions()).find((s) => isDoneForToday(s) && s.packages.includes(packageName))?.startedAt;
}

/** While ScreenLimit is not running, Android wakes it for this app only once its time is over. */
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

/**
 * The user is in this app now. The timer goes off a minute before the turn (or
 * the emergency open) ends or a closed hour begins, for the message, and then
 * at that moment itself, for the shield. Until then the minutes that are left
 * stand next to the phone's clock. Anything that closed it meanwhile, a "Quiet
 * time" from the widget say, comes at once.
 */
export async function watchDeal(app: { packageName: string; label: string }, now = new Date()): Promise<void> {
  const { packageName } = app;
  const mine = ++watch;
  inFront = app;
  // Back inside the minutes of a turn that was only a look: it counts after all.
  const back = resumeTurn(recordOf(useDeal.getState(), packageName, now), now.getTime());
  if (back) await useDeal.getState().record(packageName, back, now);
  const moment = await dealStateOf(packageName, now);
  await tellNative(packageName, moment);
  // There is one timer: another app opened meanwhile, or this one was left.
  if (!moment || mine !== watch) return;
  const at = now.getTime();
  const end = moment.state.kind === 'open' ? moment.state.until : at + 1000;
  const { headsUp, turnClock } = useSettings.getState();
  const first = headsUp && end - at > TOO_SOON_MS ? end - LAST_MINUTE_MS : end;
  await Promise.all([
    PauseLoopNative.scheduleCheck(packageName, new Date(Math.max(first, at + 1000))).catch(() => undefined),
    turnClock && moment.state.kind === 'open' ? showTurnClock(app, moment, now) : hideTurnClock(),
  ]);
}

/** The timer went off and the app is still open: a minute to round off. */
export async function lastMinute(label: string): Promise<void> {
  if (useSettings.getState().headsUp) await showLastMinute(label);
}

/** They left the app, or the shield is up. Out again within a minute of a turn's start was only a look (src/lib/deal.ts). */
export async function stopDealWatch(left?: { packageName: string; at: number }): Promise<void> {
  watch += 1;
  inFront = null;
  if (left) {
    const day = new Date(left.at);
    const look = leaveTurn(recordOf(useDeal.getState(), left.packageName, day), left.at);
    if (look) await useDeal.getState().record(left.packageName, look, day);
  }
  await Promise.all([PauseLoopNative.cancelCheck().catch(() => undefined), hideLastMinute(), hideTurnClock()]);
}

/**
 * A turn starts now, with "Use turn 2" on the shield. The clock runs from here,
 * in the app or not. False when there was nothing to take: a hand-made link to
 * the shield must not open anything.
 */
export async function startTurn(packageName: string, now = new Date()): Promise<boolean> {
  const moment = await dealStateOf(packageName, now);
  if (moment?.state.kind !== 'ask' && moment?.state.kind !== 'extra') return false;
  await useDeal.getState().record(packageName, takeTurn(moment.record, moment.deal, now, moment.state.kind === 'extra'), now);
  await tellNative(packageName, await dealStateOf(packageName, now));
  return true;
}

/**
 * A sentence or a set time changed: what Android was told about these apps may
 * not hold any more, and neither may the timer of the one that is open now
 * (next to ScreenLimit, on a split screen).
 */
export async function dealsChanged(packages = Object.keys(useDeal.getState().deals)): Promise<void> {
  for (const p of packages) await tellNative(p, await dealStateOf(p));
  if (inFront && packages.includes(inFront.packageName)) await watchDeal(inFront);
}

/** What an app chosen later starts with: the last sentence given to all of them, or half of what they do now. */
export function firstDeal(packageName: string): Deal {
  const { base } = useDeal.getState();
  return base ?? suggestDeal(useSettings.getState().baseline?.perAppDailyMinutes[packageName], FIRST_DEAL.from);
}

/** Only the test app ("Test: a new day"): turns, "Done for today" and the emergency open are back. */
export async function startDayOver(now = new Date()): Promise<void> {
  await useDeal.getState().startDayOver(now);
  for (const s of await activeDeepPauseSessions()) if (isDoneForToday(s)) await deleteDeepPauseSession(s.id);
  await emergencyBack();
  await setSetting('planSkips', {});
  await usePause.getState().endUnlocks();
  await dealsChanged();
}
