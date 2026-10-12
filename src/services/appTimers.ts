import { sameTimers, syncTimers, timersTotal } from '@/lib/appTimers';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

/**
 * Keep the app timers (GM1) in step with the chosen apps after a change in
 * Settings → Your apps. Nothing happens for someone still on one daily budget
 * (set before app timers existed): Settings → App timers moves them over.
 *
 * `measured` is the last 7 days per app, for a newly chosen app the week
 * before ScreenLimit never saw.
 */
export async function syncAppTimers(measured: Record<string, number> = {}): Promise<void> {
  const settings = useSettings.getState();
  if (Object.keys(settings.appTimers).length === 0) return;
  const usage = useUsage.getState();
  const chosen = usage.apps.filter((a) => a.selected && a.category === 'scroll').map((a) => a.package);
  const usual = { ...measured, ...(settings.baseline?.perAppDailyMinutes ?? {}) };
  const next = syncTimers(chosen, usual, settings.appTimers);
  if (sameTimers(next, settings.appTimers)) return;
  await settings.setAppTimers(next);
  await usage.saveBudget(timersTotal(next));
}
