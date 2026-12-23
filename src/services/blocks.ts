import {
  activeDeepPauseSessions,
  listApps,
  listDeepPauseSchedules,
  listHardBlockRules,
  saveDeepPauseSchedule,
} from '@/db/repositories';
import type { DeepPauseSchedule, DeepPauseSession } from '@/lib/deepPause';
import type { HardBlockRule } from '@/lib/hardBlock';
import { activeApps, activeSchedules, activeSessions, followFreeApp } from '@/lib/premium';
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
  const premium = isPremium();
  return { schedules: activeSchedules(schedules, premium, paused), sessions: activeSessions(sessions, premium) };
}

/** The free app changed: its blocks go along with it. */
export async function moveBlocksToFreeApp(from: string | null, to: string): Promise<void> {
  for (const s of followFreeApp(await listDeepPauseSchedules(), from, to)) await saveDeepPauseSchedule(s);
}

/** The strict rules, while Strict mode is on (it is off without Premium). */
export async function strictRules(): Promise<HardBlockRule[]> {
  return useSettings.getState().isModuleOn('hard') ? listHardBlockRules() : [];
}
