import { getBudget, listApps } from '@/db/repositories';
import { limitEndsAt } from '@/lib/limits';
import { sumPackages } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { useSettings } from '@/store/settings';

/**
 * When this app's limit runs out in the session that starts now: its own App
 * limit, else the Daily limit for all chosen apps. Null when there is none, or
 * when it was already used up on opening (Geoff, 2026-12-18: a limit goes before
 * a pause, also in the middle of an app).
 */
export async function limitEndsAtFor(packageName: string, now = Date.now()): Promise<number | null> {
  try {
    const settings = useSettings.getState();
    const timer = settings.appTimers[packageName] ?? 0;
    const today = await systemUsage.today();
    if (timer > 0) return limitEndsAt(now, today.perPackage[packageName] ?? 0, timer);
    if (!settings.isModuleOn('budget')) return null;
    const [budgetMin, apps] = await Promise.all([getBudget(), listApps()]);
    const used = sumPackages(today, new Set(apps.filter((a) => a.selected).map((a) => a.package)));
    return limitEndsAt(now, used, budgetMin);
  } catch {
    return null;
  }
}
