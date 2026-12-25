import {
  activeDeepPauseSessions,
  getBudget,
  getStrictBudget,
  listApps,
  listDeepPauseSchedules,
  listHardBlockRules,
  saveDeepPauseSchedule,
  saveHardBlockRule,
} from '@/db/repositories';
import { limitedApps, strictLimitOf } from '@/lib/appTimers';
import type { DeepPauseSchedule, DeepPauseSession } from '@/lib/deepPause';
import type { HardBlockRule } from '@/lib/hardBlock';
import { activeApps, activeRules, activeSchedules, followFreeApp } from '@/lib/premium';
import { sumPackages, type DayUsage } from '@/lib/usage';
import { isPremium } from '@/store/premium';
import { useSettings } from '@/store/settings';

/** The chosen apps that are really paused: every one with Premium, one without (src/lib/premium.ts). */
export async function pausedPackages(): Promise<Set<string>> {
  const { baseline, freeApp } = useSettings.getState();
  return activeApps(await listApps(), isPremium(), baseline?.perAppDailyMinutes ?? {}, freeApp);
}

/**
 * The blocks and strict rules that count right now, given Premium and their
 * switches. One place for it, so the pause, the watch lists and "what happens
 * next in this app" can never disagree about which blocks run.
 */
export async function runningBlocks(): Promise<{ schedules: DeepPauseSchedule[]; sessions: DeepPauseSession[] }> {
  if (!useSettings.getState().isModuleOn('deep')) return { schedules: [], sessions: [] };
  const [schedules, sessions, paused] = await Promise.all([listDeepPauseSchedules(), activeDeepPauseSessions(), pausedPackages()]);
  // A Focus closes the apps it was started for, also when the free app changes meanwhile.
  return { schedules: activeSchedules(schedules, isPremium(), paused), sessions };
}

/** What "an hour over my limit" counts: minutes and limit of every app with Premium, of the free app without. */
export async function strictCount(today: DayUsage): Promise<{ usedMin: number; limitMin: number }> {
  const { appTimers } = useSettings.getState();
  const [paused, total, strict] = await Promise.all([pausedPackages(), getBudget(), getStrictBudget()]);
  return {
    usedMin: sumPackages(today, limitedApps(paused, appTimers)),
    limitMin: isPremium() ? strict : strictLimitOf(appTimers, paused, total, strict),
  };
}

/** The free app changed: its blocks go along with it. */
export async function moveBlocksToFreeApp(from: string | null, to: string): Promise<void> {
  for (const s of followFreeApp(await listDeepPauseSchedules(), from, to)) await saveDeepPauseSchedule(s);
  for (const r of await listHardBlockRules()) {
    if ((from === null || r.packages.includes(from)) && !r.packages.includes(to)) await saveHardBlockRule({ ...r, packages: [...r.packages, to] });
  }
}

/** The strict rules, while they are on: free, for the free app. */
export async function strictRules(): Promise<HardBlockRule[]> {
  if (!useSettings.getState().isModuleOn('hard')) return [];
  const [rules, paused] = await Promise.all([listHardBlockRules(), pausedPackages()]);
  return activeRules(rules, isPremium(), paused);
}
