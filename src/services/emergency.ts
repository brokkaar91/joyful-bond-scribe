import { getSetting, setSetting } from '@/db/repositories';
import { EMERGENCY_OPEN_MIN, emergencyLeft } from '@/lib/emergency';
import { useDeal } from '@/store/deal';
import { usePause } from '@/store/pause';

/** When it was used, on disk: what is stored decides, never the screen's own parameters. */
const KEY = 'strictEmergencies';

/** Whether today's emergency open is still there. */
export async function emergencyAvailable(now = new Date()): Promise<boolean> {
  return emergencyLeft(await getSetting<number[]>(KEY, []), now);
}

/**
 * The app opens right away for EMERGENCY_OPEN_MIN minutes, from any pause. A
 * website has a window of its own (`site`), so the rest of the browser stays
 * as it was. False when it was used today.
 */
export async function openInEmergency(packageName: string, now = new Date(), site = false): Promise<boolean> {
  if (!(await emergencyAvailable(now))) return false;
  // Saved first: Android closing Turtle Mode must not cost the user an open they already used.
  await setSetting(KEY, [now.getTime()]);
  if (site) return true;
  await usePause.getState().grantUnlock(packageName, new Date(now.getTime() + EMERGENCY_OPEN_MIN * 60_000));
  // For looking back: a day with one is half a shield in Insights. Not saved is no reason to stay closed.
  await useDeal.getState().note(packageName, (r) => ({ ...r, emergency: true }), now).catch(() => undefined);
  return true;
}

/** Only the test app ("Test: a new day"). */
export async function emergencyBack(): Promise<void> {
  await setSetting(KEY, []);
}
