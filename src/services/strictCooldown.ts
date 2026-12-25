import { emergencyUnlocksToday, getSetting, recordEmergencyUnlock, setSetting } from '@/db/repositories';
import {
  EARLY_OPEN_MIN,
  EMERGENCY_OPEN_MIN,
  cooldownPhase,
  emergencyLeft,
  startCooldown,
  type Cooldown,
} from '@/lib/hardBlock';
import { cancelNudge, scheduleCooldownDone } from '@/services/notifications';
import { usePause } from '@/store/pause';

/**
 * The cooldown out of a strict block (src/lib/hardBlock.ts): a wait per app,
 * kept on disk so it survives Android closing ScreenLimit, with a notification
 * when it is done. What is stored decides, never the screen's own parameters:
 * a hand-made link to the block screen must not open anything. Early opens are
 * counted in the emergency_unlocks table, which sets the next wait.
 */

const KEY = 'strictCooldowns';

type Stored = Cooldown & { notificationId: string | null };

async function load(): Promise<Record<string, Stored>> {
  return getSetting<Record<string, Stored>>(KEY, {});
}

async function save(all: Record<string, Stored>): Promise<void> {
  await setSetting(KEY, all);
}

export type StrictCooldownState = { cooldown: Cooldown | null; earlyOpensToday: number };

export async function strictCooldownState(packageName: string, now = new Date()): Promise<StrictCooldownState> {
  const [all, earlyOpensToday] = await Promise.all([load(), emergencyUnlocksToday(now)]);
  return { cooldown: all[packageName] ?? null, earlyOpensToday };
}

/** Start waiting for this app. A wait that is still running or done is kept. */
export async function startStrictCooldown(packageName: string, appLabel: string, now = new Date()): Promise<Cooldown> {
  const all = await load();
  const current = all[packageName];
  if (current && cooldownPhase(current, now.getTime()).kind !== 'none') {
    return { startedAt: current.startedAt, readyAt: current.readyAt };
  }
  const cooldown = startCooldown(await emergencyUnlocksToday(now), now.getTime());
  const minutes = Math.round((cooldown.readyAt - cooldown.startedAt) / 60_000);
  const notificationId = await scheduleCooldownDone(appLabel, minutes, (cooldown.readyAt - now.getTime()) / 1000);
  await save({ ...all, [packageName]: { ...cooldown, notificationId } });
  return cooldown;
}

/** "Keep it closed": the wait ends and nothing opens. */
export async function cancelStrictCooldown(packageName: string): Promise<void> {
  const all = await load();
  const current = all[packageName];
  if (!current) return;
  if (current.notificationId) await cancelNudge(current.notificationId);
  const { [packageName]: _gone, ...rest } = all;
  await save(rest);
}

/**
 * Open the app for EARLY_OPEN_MIN minutes, only once its wait is done.
 * Returns false when there is no finished wait.
 */
export async function openAfterCooldown(packageName: string, now = new Date()): Promise<boolean> {
  const all = await load();
  if (cooldownPhase(all[packageName], now.getTime()).kind !== 'ready') return false;
  // The window is saved before anything else, so an open the user waited for
  // can never be lost to Android closing the app.
  await usePause.getState().grantUnlock(packageName, new Date(now.getTime() + EARLY_OPEN_MIN * 60_000));
  await recordEmergencyUnlock(now);
  const { [packageName]: _used, ...rest } = all;
  await save(rest);
  return true;
}

const EMERGENCY_KEY = 'strictEmergencies';

/** Whether today's emergency open is still there. */
export async function emergencyAvailable(now = new Date()): Promise<boolean> {
  return emergencyLeft(await getSetting<number[]>(EMERGENCY_KEY, []), now);
}

/**
 * The emergency open: the app opens right away for EMERGENCY_OPEN_MIN minutes,
 * once a day, from any pause. A running wait for it ends. A website has a
 * window of its own (`site`), so the rest of the browser stays as it was.
 * Returns false when it was used today.
 */
export async function openInEmergency(packageName: string, now = new Date(), site = false): Promise<boolean> {
  if (!(await emergencyAvailable(now))) return false;
  // Saved first, like the early open: Android closing ScreenLimit must not
  // cost the user an open they already used.
  await setSetting(EMERGENCY_KEY, [now.getTime()]);
  if (site) return true;
  await usePause.getState().grantUnlock(packageName, new Date(now.getTime() + EMERGENCY_OPEN_MIN * 60_000));
  await cancelStrictCooldown(packageName);
  return true;
}
