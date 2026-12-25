import { deleteDeepPauseSchedule, listApps, listDeepPauseSchedules, saveDeepPauseSchedule, setSetting } from '@/db/repositories';
import { nextWindow } from '@/lib/deepPause';
import { isDoneForToday } from '@/lib/doneForToday';
import { isPlanOn, type Plan, type Skips } from '@/lib/plan';
import { activeApps, followFreeApp } from '@/lib/premium';
import { closings, dealsChanged } from '@/services/deal';
import { endFocus } from '@/services/focus';
import { syncWidgets } from '@/services/widgets';
import { isPremium } from '@/store/premium';
import { useSettings } from '@/store/settings';

/** Set times (src/lib/plan.ts), kept on the phone. Every change reaches the widget and Android's own copy at once. */

async function changed(): Promise<void> {
  await dealsChanged();
  await syncWidgets().catch(() => undefined);
}

/** A set time that was ended early and then changed starts over: the skip was about the old hours. */
async function forgetSkip(id: string): Promise<void> {
  const { [id]: gone, ...rest } = (await closings()).skips;
  if (gone !== undefined) await setSetting('planSkips', rest);
}

export async function savePlan(plan: Plan): Promise<void> {
  await saveDeepPauseSchedule(plan);
  await forgetSkip(plan.id);
  await changed();
}

export async function deletePlan(id: string): Promise<void> {
  await deleteDeepPauseSchedule(id);
  await forgetSkip(id);
  await changed();
}

/**
 * "Open my apps again": "Quiet time" ends, and a set time that runs leaves the
 * apps alone until its end; next time it is there again. What is locked stays.
 */
export async function openAgain(now = new Date()): Promise<void> {
  const { sessions, plans, skips } = await closings(now);
  const running = plans.filter((p) => !p.unbreakable && isPlanOn(p, skips, now));
  if (running.length > 0) {
    const kept: Skips = Object.fromEntries(Object.entries(skips).filter(([, until]) => until > now.getTime()));
    for (const p of running) kept[p.id] = nextWindow(p, now)!.end.getTime();
    await setSetting('planSkips', kept);
  }
  for (const s of sessions) if (!s.unbreakable && !isDoneForToday(s)) await endFocus(s);
  await changed();
}

/** The free app changed: the set times that closed the old one go along with it. */
export async function movePlansToFreeApp(from: string | null, to: string): Promise<void> {
  for (const p of followFreeApp(await listDeepPauseSchedules(), from, to)) await saveDeepPauseSchedule(p);
}

/** The chosen apps with an agreement that counts: every one with Premium, one without (src/lib/premium.ts). */
export async function agreedPackages(): Promise<string[]> {
  const { baseline, freeApp } = useSettings.getState();
  const apps = await listApps();
  const active = activeApps(apps, isPremium(), baseline?.perAppDailyMinutes ?? {}, freeApp);
  return apps.filter((a) => active.has(a.package) && a.category !== 'ai').map((a) => a.package);
}
