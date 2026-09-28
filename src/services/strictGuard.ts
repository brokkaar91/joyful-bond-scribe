import { Alert } from 'react-native';

import { activeDeepPauseSessions, listDeepPauseSchedules, listHardBlockRules } from '@/db/repositories';
import { isScheduleLocked, isSessionActive, nextWindow, type DeepPauseSchedule } from '@/lib/deepPause';
import { formatClock } from '@/lib/format';
import { ruleInForce } from '@/lib/hardBlock';
import { activeSchedules, activeSessions } from '@/lib/premium';
import { isPremium } from '@/store/premium';
import { tr } from '@/i18n';

/**
 * Strict means strict: a running strict block, or an automatic strict rule,
 * cannot be switched off in a weak moment through a side door (a module
 * switch, a schedule toggle, the block editor). Uninstalling is never blocked
 * and the cooldown on the block screen always works (CLAUDE.md rules 4 and 5).
 */

/** True, after telling the user why, when this schedule cannot change now. */
export function refuseLockedSchedule(schedule: DeepPauseSchedule, now = new Date()): boolean {
  // Without Premium a strict block is an ordinary one (src/lib/premium.ts).
  if (!isPremium() || !isScheduleLocked(schedule, now)) return false;
  const end = nextWindow(schedule, now)?.end;
  Alert.alert(
    end ? tr('This strict block runs until {time}', { time: formatClock(end) }) : tr('Strict mode is on'),
    tr('It can’t be switched off, changed or deleted until then. On the block screen you can still open an app after a short wait.'),
  );
  return true;
}

/**
 * True, after telling the user why, when switching this module off would end
 * a strict block or rule early.
 */
export async function refuseStrictModuleOff(key: string, now = new Date()): Promise<boolean> {
  if (key === 'deep') {
    const premium = isPremium();
    const [allSessions, allSchedules] = await Promise.all([activeDeepPauseSessions(), listDeepPauseSchedules()]);
    // Only what the watcher enforces counts: without Premium strict blocks end.
    const sessions = activeSessions(allSessions, premium);
    const schedules = activeSchedules(allSchedules, premium);
    const running =
      sessions.some((s) => s.unbreakable && isSessionActive(s, now)) ||
      schedules.some((s) => isScheduleLocked(s, now));
    if (!running) return false;
    Alert.alert(
      tr('Strict mode is on'),
      tr('Blocks can’t be switched off while a strict block is running. It ends on its own.'),
    );
    return true;
  }
  if (key === 'hard') {
    const rules = await listHardBlockRules();
    if (!isPremium() || !rules.some((r) => ruleInForce(r, now))) return false;
    Alert.alert(
      tr('Strict mode is on'),
      tr('Switch the automatic rule off under Strict mode first. That takes effect tomorrow, so it can’t be undone in a weak moment.'),
    );
    return true;
  }
  return false;
}
