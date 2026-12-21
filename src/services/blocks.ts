import { activeDeepPauseSessions, listDeepPauseSchedules, listHardBlockRules } from '@/db/repositories';
import type { DeepPauseSchedule, DeepPauseSession } from '@/lib/deepPause';
import type { HardBlockRule } from '@/lib/hardBlock';
import { activeSchedules, activeSessions } from '@/lib/premium';
import { isPremium } from '@/store/premium';
import { useSettings } from '@/store/settings';

/**
 * The blocks and strict rules that count right now, given Premium and their
 * switches. One place for it, so the pause, the watch lists and "what happens
 * next in this app" can never disagree about which blocks run.
 */
export async function runningBlocks(): Promise<{ schedules: DeepPauseSchedule[]; sessions: DeepPauseSession[] }> {
  if (!useSettings.getState().isModuleOn('deep')) return { schedules: [], sessions: [] };
  const [schedules, sessions] = await Promise.all([listDeepPauseSchedules(), activeDeepPauseSessions()]);
  const premium = isPremium();
  return { schedules: activeSchedules(schedules, premium), sessions: activeSessions(sessions, premium) };
}

/** The strict rules, while Strict mode is on (it is off without Premium). */
export async function strictRules(): Promise<HardBlockRule[]> {
  return useSettings.getState().isModuleOn('hard') ? listHardBlockRules() : [];
}
