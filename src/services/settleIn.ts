import { deleteDeepPauseSchedule, getSetting, listApps, listDeepPauseSchedules, setSetting } from '@/db/repositories';
import { dealFromLimits, nearestLateFrom } from '@/lib/deal';
import { isEvening } from '@/lib/plan';
import { useDeal } from '@/store/deal';

const KEY = 'oneAgreement';

/**
 * Once, on a phone that had the version with separate limits: each app's App
 * limit, the Scroll limit and the evening block become its agreement, as close
 * to what it was as the sentence gets. Its other blocks go on as set times.
 */
export async function settleIn(now = new Date()): Promise<void> {
  if (await getSetting(KEY, false)) return;
  const [apps, plans, timers, together, scroll] = await Promise.all([
    listApps(),
    listDeepPauseSchedules(),
    getSetting<Record<string, number>>('appTimers', {}),
    getSetting('budgetMin', 0),
    getSetting<{ afterMin?: number } | null>('doomscroll', null),
  ]);
  const chosen = apps.filter((a) => a.selected && a.category !== 'ai').map((a) => a.package);
  // The evening is a word of every sentence now, so it must not close the apps a second time.
  const evenings = plans.filter(isEvening);
  const evening = evenings.find((p) => p.enabled);
  const from = evening ? nearestLateFrom(evening.fromHour) : null;
  const each = Object.keys(timers).length > 0 ? 0 : together / Math.max(1, chosen.length);
  await useDeal.getState().ensure(chosen, (p) => dealFromLimits({ limitMin: timers[p] ?? each, turnMin: scroll?.afterMin ?? 15, from }), now);
  for (const p of evenings) await deleteDeepPauseSchedule(p.id);
  // The test app says once what is new to whoever had a version before.
  await setSetting('trial.newInThis', await getSetting('onboardingDone', false));
  await setSetting(KEY, true);
}
