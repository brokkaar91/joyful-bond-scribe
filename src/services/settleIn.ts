import { deleteDeepPauseSchedule, getSetting, listApps, listDeepPauseSchedules, setSetting } from '@/db/repositories';
import { dealDay, dealFromLimits, nearestLateFrom, type DealLog, type SavedDeal } from '@/lib/deal';
import { oneDeal, oneLog, type OldDeals } from '@/lib/dealOld';
import { isEvening } from '@/lib/plan';

const KEY = 'oneTotal';

/**
 * Once, on a phone that had an earlier version. With separate limits: the App
 * limits together, the Scroll limit and the evening block become the agreement,
 * as close to what it was as the sentence gets, and the other blocks go on as
 * set times. With an agreement for each app: their minutes together.
 *
 * Before the agreement is read into memory (src/app/_layout.tsx).
 */
export async function settleIn(now = new Date()): Promise<void> {
  if (await getSetting(KEY, false)) return;
  const [apps, kept, old] = await Promise.all([listApps(), getSetting<{ saved: SavedDeal | null } | null>('agreement', null), getSetting<OldDeals | null>('deals', null)]);
  const chosen = apps.filter((a) => a.selected && a.category !== 'ai').map((a) => a.package);
  if (!kept?.saved && chosen.length > 0) {
    const saved = (old && oneDeal(old, chosen, now)) ?? (await fromLimits(chosen, now));
    await setSetting('agreement', { saved, apps: Object.fromEntries(chosen.map((p) => [p, old?.deals[p]?.started ?? dealDay(now)])) });
    if (old) await setSetting('dealLog', oneLog(await getSetting<DealLog>('dealLog', {})));
  }
  await setSetting(KEY, true);
}

async function fromLimits(chosen: string[], now: Date): Promise<SavedDeal> {
  const [plans, timers, budget, scroll] = await Promise.all([
    listDeepPauseSchedules(),
    getSetting<Record<string, number>>('appTimers', {}),
    getSetting('budgetMin', 0),
    getSetting<{ afterMin?: number } | null>('doomscroll', null),
  ]);
  // The evening is a rule of the agreement now, so it must not close the apps a second time.
  const evenings = plans.filter(isEvening);
  const evening = evenings.find((p) => p.enabled);
  const limits = chosen.map((p) => timers[p] ?? 0);
  // An app without a limit had no maximum, and then neither do they together.
  const limitMin = limits.some((m) => m > 0) ? (limits.every((m) => m > 0) ? limits.reduce((a, b) => a + b, 0) : 0) : budget;
  const deal = dealFromLimits({ limitMin, turnMin: scroll?.afterMin ?? 15, from: evening ? nearestLateFrom(evening.fromHour) : null });
  for (const p of evenings) await deleteDeepPauseSchedule(p.id);
  // The apps that did have a limit of their own keep it.
  return { deal: limitMin === 0 ? { ...deal, own: Object.fromEntries(chosen.flatMap((p) => (timers[p] ? [[p, timers[p]]] : []))) } : deal, started: dealDay(now), changedAt: now.getTime() };
}
