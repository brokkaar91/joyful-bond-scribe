import { getBudget, listApps } from '@/db/repositories';
import { limitedApps, limitFor } from '@/lib/appTimers';
import { limitEndsAt } from '@/lib/limits';
import { firstStop, limitStopAt, nextBlockAt, type Stop } from '@/lib/nextStop';
import { sumPackages } from '@/lib/usage';
import { runningBlocks, strictCount, strictRules } from '@/services/blocks';
import * as systemUsage from '@/services/usage';
import { usePause } from '@/store/pause';
import { useSettings } from '@/store/settings';

/**
 * What comes first for an app that is open now: a block that begins (or whose
 * ten minutes are up), or its App limit or the Daily limit running out. Null
 * when nothing is coming. A limit already used up on opening is not a stop:
 * that opening had the longer pause (Geoff, 2026-12-18). `quietUntil`: no limit
 * comes before this, so it never follows right on the last pause; `before` is
 * the stop that was planned until now, so a limit still waiting is not lost.
 */
export async function nextStopFor(
  packageName: string,
  now = Date.now(),
  { quietUntil = 0, before = null }: { quietUntil?: number; before?: Stop | null } = {},
): Promise<Stop | null> {
  try {
    const settings = useSettings.getState();
    const [today, apps, budgetMin, { schedules }, rules] = await Promise.all([
      systemUsage.today(),
      listApps(),
      getBudget(),
      runningBlocks(),
      strictRules(),
    ]);
    const chosen = new Set(apps.filter((a) => a.selected).map((a) => a.package));
    const usedMin = sumPackages(today, limitedApps(chosen, settings.appTimers));
    const strict = await strictCount(today);
    const windowUntil = usePause.getState().blockWindowUntil(packageName, now);
    const blockAt = nextBlockAt({ packageName, now: new Date(now), schedules, rules, windowUntil, usedMin: strict.usedMin, strictBudgetMin: strict.limitMin });
    // Inside a block's ten minutes the block itself is the next stop; a limit
    // in between would only be a second interruption right before it.
    if (windowUntil !== null || !chosen.has(packageName) || !settings.isModuleOn('budget')) return firstStop(blockAt, null);
    const limit = limitFor(packageName, settings.appTimers, budgetMin);
    const used = limit?.scope === 'app' ? (today.perPackage[packageName] ?? 0) : usedMin;
    return firstStop(blockAt, limitStopAt(limit ? limitEndsAt(now, used, limit.min) : null, quietUntil, before));
  } catch {
    return null;
  }
}
