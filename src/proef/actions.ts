import { getSetting, listDeepPauseSchedules, saveDeepPauseSchedule, setSetting } from '@/db/repositories';
import { momentsWith, momentsWithout, spread, type Grant } from '@/lib/simple';
import { timersTotal, type AppTimers } from '@/lib/appTimers';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { refuseLockedSchedule } from '@/services/strictGuard';
import { useClosed } from '@/store/closed';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

/**
 * What a tap in the trial changes (docs/PROEF.md), for both versions. They
 * share the stores with the real screens, so switching versions keeps it all.
 */

const chosenNow = () => useUsage.getState().apps.filter((a) => a.selected && a.category === 'scroll').map((a) => a.package);

async function saveTimers(timers: AppTimers): Promise<void> {
  await useSettings.getState().setAppTimers(timers);
  await useUsage.getState().saveBudget(timersTotal(timers));
}

/** Closed, minutes a day, or free. A closed app has no minutes, so it does not count in the total. */
export async function setGrant(pkg: string, grant: Grant): Promise<void> {
  await useClosed.getState().setClosed(pkg, grant === 'closed');
  const minutes = typeof grant === 'number' ? grant : 0;
  const now = useSettings.getState().appTimers;
  if (now[pkg] !== minutes) await saveTimers({ ...now, [pkg]: minutes });
  await syncNativeWatchLists();
  await useUsage.getState().refresh();
}

export async function setClosedWhenUp(packages: string[], on: boolean): Promise<void> {
  await useClosed.getState().setWhenUp(packages, on);
  await syncNativeWatchLists();
}

export async function openTodayAgain(pkg: string): Promise<void> {
  await useClosed.getState().endNotToday(pkg);
  await syncNativeWatchLists();
}

export async function addChosenApp(app: { packageName: string; label: string }, minutes: number): Promise<void> {
  const before = chosenNow();
  await useUsage.getState().addApp(app);
  await saveTimers({ ...useSettings.getState().appTimers, [app.packageName]: minutes });
  for (const s of momentsWith(await listDeepPauseSchedules(), before, app.packageName)) await saveDeepPauseSchedule(s);
  await syncNativeWatchLists();
  await useUsage.getState().refresh();
}

/** False when a strict moment that runs now says no. */
export async function removeChosenApp(pkg: string): Promise<boolean> {
  const moments = momentsWithout(await listDeepPauseSchedules(), pkg);
  if (moments.some((s) => refuseLockedSchedule(s))) return false;
  for (const s of moments) await saveDeepPauseSchedule(s);
  await useUsage.getState().toggleApp(pkg);
  await saveTimers(Object.fromEntries(Object.entries(useSettings.getState().appTimers).filter(([p]) => p !== pkg)));
  await useClosed.getState().tidy(chosenNow());
  await syncNativeWatchLists();
  await useUsage.getState().refresh();
  return true;
}

export const readSites = () => getSetting<string[]>('blockedSites', []);

export async function setSites(sites: string[]): Promise<void> {
  await setSetting('blockedSites', sites);
  const settings = useSettings.getState();
  if (sites.length > 0 && !settings.isModuleOn('websites')) await settings.setModule('websites', true);
  await syncNativeWatchLists();
}

/** The first minute: these apps, this much time together. */
export async function setTimeTogether(totalMin: number, usual: Record<string, number>): Promise<void> {
  await useClosed.getState().tidy(chosenNow());
  for (const pkg of useClosed.getState().closed) await useClosed.getState().setClosed(pkg, false);
  await saveTimers(spread(totalMin, usual, chosenNow()));
}
