import { activeDeepPauseSessions, deleteDeepPauseSession, listDeepPauseSchedules, setSetting } from '@/db/repositories';
import {
  FIRST_DEAL,
  dealForGoal,
  dealNow,
  nearestLateFrom,
  suggestDeal,
  takeTurn,
  type Deal,
  type DealMoment,
} from '@/lib/deal';
import { isSessionActive, type DeepPauseSession } from '@/lib/deepPause';
import { isDoneForToday } from '@/lib/doneForToday';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { dealOf, recordOf, useDeal } from '@/store/deal';
import { usePause } from '@/store/pause';
import { useSettings } from '@/store/settings';

/**
 * One agreement per app, at run time. What the sentence says about this moment
 * (`dealStateOf`), a turn that starts, and the timer that brings the shield
 * back when it is over. When it comes up is for the foreground watcher.
 */

/** "Not now" for this app: the longest one that runs, and whether one of them is locked. */
export function quietFor(packageName: string, sessions: DeepPauseSession[], now: Date): { until: number; strict: boolean } | null {
  const running = sessions.filter((s) => !isDoneForToday(s) && s.packages.includes(packageName) && isSessionActive(s, now));
  if (running.length === 0) return null;
  return { until: Math.max(...running.map((s) => s.endsAt)), strict: running.some((s) => s.unbreakable) };
}

/** What holds for this app now, from what is in memory. Null: it has no agreement. */
export function momentOf(packageName: string, sessions: DeepPauseSession[], now: Date, s = useDeal.getState()): DealMoment | null {
  const deal = dealOf(s, packageName, now);
  if (!deal) return null;
  const record = recordOf(s, packageName, now);
  const done = sessions.find((x) => isDoneForToday(x) && x.packages.includes(packageName) && isSessionActive(x, now));
  const state = dealNow({
    deal,
    record,
    quiet: quietFor(packageName, sessions, now),
    doneUntil: done?.endsAt ?? null,
    unlockedUntil: usePause.getState().unlockedUntilFor(packageName)?.getTime() ?? null,
    now,
  });
  return { deal, record, state };
}

export async function dealStateOf(packageName: string, now = new Date()): Promise<DealMoment | null> {
  await useDeal.getState().load();
  return momentOf(packageName, await activeDeepPauseSessions(), now);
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

/** Which app the timer is for: raised with every app that is opened or left. */
let watch = 0;

/**
 * The user is in this app now: the shield comes back when the turn (or the
 * emergency open) ends or the night begins, whichever is first. Anything that
 * closed it meanwhile, a "Not now" from the widget say, comes at once.
 */
export async function watchDeal(packageName: string, now = new Date()): Promise<void> {
  const mine = ++watch;
  const moment = await dealStateOf(packageName, now);
  await tellNative(packageName, moment);
  // There is one timer: another app opened meanwhile, or this one was left.
  if (!moment || mine !== watch) return;
  const at = moment.state.kind === 'open' ? moment.state.until : now.getTime() + 1000;
  await PauseLoopNative.scheduleDoomscrollCheck(packageName, new Date(Math.max(at, now.getTime() + 1000))).catch(() => undefined);
}

export async function stopDealWatch(): Promise<void> {
  watch += 1;
  await PauseLoopNative.cancelDoomscrollCheck().catch(() => undefined);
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

/** The sentence changed: what Android was told about these apps may not hold any more. */
export async function dealsChanged(packages: string[]): Promise<void> {
  for (const p of packages) await tellNative(p, await dealStateOf(p));
}

/** The first sentence for apps that had an App limit or a Bedtime: as close to those as it gets. */
export async function firstDeals(): Promise<(packageName: string) => Deal> {
  const { base } = useDeal.getState();
  if (base) return () => base;
  const { appTimers, baseline } = useSettings.getState();
  const bedtime = (await listDeepPauseSchedules()).find((s) => s.enabled && (s.fromHour >= 20 || s.fromHour < 3) && s.toHour >= 4 && s.toHour <= 11);
  const from = bedtime ? nearestLateFrom(bedtime.fromHour) : FIRST_DEAL.from;
  return (p) => {
    const limit = appTimers[p] ?? 0;
    return limit > 0 ? dealForGoal(limit, from) : suggestDeal(baseline?.perAppDailyMinutes[p], from);
  };
}

/** Only the test app ("Test: a new day"): turns, "Done for today" and the emergency open are back. */
export async function startDayOver(now = new Date()): Promise<void> {
  await useDeal.getState().startDayOver(now);
  for (const s of await activeDeepPauseSessions()) if (isDoneForToday(s)) await deleteDeepPauseSession(s.id);
  await setSetting('strictEmergencies', []);
  await usePause.getState().endUnlocks();
  for (const p of Object.keys(useDeal.getState().deals)) await tellNative(p, null);
}
