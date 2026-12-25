import { Alert } from 'react-native';

import { activeDeepPauseSessions, listDeepPauseSchedules, listHardBlockRules } from '@/db/repositories';
import { isScheduleLocked, isSessionActive, nextWindow, type DeepPauseSchedule } from '@/lib/deepPause';
import { isHeld, newTurnsAt } from '@/lib/deal';
import { formatClock } from '@/lib/format';
import { activeRule, ruleInForce } from '@/lib/hardBlock';
import { runningBlocks, strictCount, strictRules } from '@/services/blocks';
import { quietFor } from '@/services/deal';
import { dealMode, recordOf, useDeal } from '@/store/deal';
import { isPremium } from '@/store/premium';
import { useUsage } from '@/store/usage';
import { tr } from '@/i18n';

/**
 * Strict means strict: a running strict block, or an automatic strict rule,
 * cannot be switched off in a weak moment through a side door (a module
 * switch, a schedule toggle, the block editor). Uninstalling is never blocked
 * and the cooldown on the block screen always works (CLAUDE.md rules 4 and 5).
 */

/** True, after telling the user why, when this schedule cannot change now. */
export function refuseLockedSchedule(schedule: DeepPauseSchedule, now = new Date()): boolean {
  if (!isScheduleLocked(schedule, now)) return false;
  const end = nextWindow(schedule, now)?.end;
  Alert.alert(
    end ? tr('Locked until {time}', { time: formatClock(end) }) : tr('Your apps are locked'),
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
    const [sessions, schedules] = await Promise.all([activeDeepPauseSessions(), listDeepPauseSchedules()]);
    const running =
      sessions.some((s) => s.unbreakable && isSessionActive(s, now)) ||
      schedules.some((s) => isScheduleLocked(s, now));
    if (!running) return false;
    Alert.alert(
      tr('Your apps are locked'),
      tr('Blocks can’t be switched off while a strict block is running. It ends on its own.'),
    );
    return true;
  }
  if (key === 'hard') {
    const rules = await listHardBlockRules();
    if (!rules.some((r) => ruleInForce(r, now))) return false;
    Alert.alert(
      tr('Your apps are locked'),
      tr('Switch it off first under Rules, at “Locked by itself”. That takes effect tomorrow, so it can’t be undone in a weak moment.'),
    );
    return true;
  }
  return false;
}

/**
 * True, after telling the user why, when taking this app off the list would be
 * the way around its agreement: used up is used up, and a locked "Quiet time".
 */
export async function refuseHeldDeal(packageName: string, now = new Date()): Promise<boolean> {
  if (!dealMode()) return false;
  const s = useDeal.getState();
  const saved = s.deals[packageName];
  const locked = quietFor(packageName, await activeDeepPauseSessions(now), now)?.strict ?? false;
  if (!locked && !(saved && isHeld(saved, recordOf(s, packageName, now), now))) return false;
  Alert.alert(
    tr('Your agreement holds today'),
    locked
      ? tr('Your apps are locked for now. After that you can take this app off the list.')
      : tr('You can take this app off the list tomorrow from {time}. That way it can’t be undone in a weak moment.', { time: formatClock(newTurnsAt(now)) }),
  );
  return true;
}

/**
 * True, after telling the user why, when another free app (or none) would open
 * the one that is locked right now. With Premium nothing depends on that choice.
 */
export async function refuseFreeAppChange(current: string | null, now = new Date()): Promise<boolean> {
  if (dealMode()) return current !== null && refuseHeldDeal(current, now);
  if (isPremium() || !current) return false;
  const [{ schedules }, rules, count] = await Promise.all([runningBlocks(), strictRules(), strictCount(useUsage.getState().today)]);
  const ctx = { now, packageName: current, budgetUsedMin: count.usedMin, budgetMin: count.limitMin, deepPauseActive: false };
  const locked =
    schedules.some((s) => s.packages.includes(current) && isScheduleLocked(s, now)) ||
    activeRule(rules, ctx) !== null;
  if (!locked) return false;
  Alert.alert(
    tr('Your app is locked'),
    tr('You can choose another free app when the lock is off. That way it can’t be undone in a weak moment.'),
  );
  return true;
}
