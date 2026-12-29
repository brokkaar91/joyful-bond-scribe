import { Alert } from 'react-native';

import { tr } from '@/i18n';
import { isHeld, newDayAt } from '@/lib/deal';
import { nextWindow } from '@/lib/deepPause';
import { formatClock } from '@/lib/format';
import { quietOf, type Plan } from '@/lib/plan';
import { closings } from '@/services/deal';
import { dealToday, openedToday, useDeal } from '@/store/deal';

/**
 * What is agreed holds: no side door in a weak moment. Uninstalling is never
 * blocked and the emergency button always works (CLAUDE.md rules 4 and 5).
 */

/** True, after telling the user why, when this set time is locked and running: it cannot be changed, switched off or deleted. */
export function refuseLockedPlan(plan: Plan, now = new Date()): boolean {
  const win = plan.unbreakable ? nextWindow(plan, now) : null;
  if (!win?.active) return false;
  Alert.alert(tr('Locked until {time}', { time: formatClock(win.end) }), tr('You can change it after that. Really need an app? Your shield has an emergency button.'));
  return true;
}

/**
 * True, after telling the user why, when taking this app off the list would be
 * the way around its agreement: used up is used up (when they agreed on that),
 * and a lock is a lock.
 */
export async function refuseHeldDeal(packageName: string, now = new Date()): Promise<boolean> {
  const s = useDeal.getState();
  const { saved } = s;
  const locked = quietOf(packageName, await closings(now), now)?.strict ?? false;
  const final = saved !== null && s.apps[packageName] !== undefined && (dealToday(s, now)?.lock ?? false) && isHeld(saved, openedToday(s, now), now);
  if (!locked && !final) return false;
  Alert.alert(
    tr('Your agreement holds today'),
    locked
      ? tr('Your apps are locked for now. After that you can take this app off the list.')
      : tr('You can take this app off the list tomorrow from {time}. That way it can’t be undone in a weak moment.', { time: formatClock(newDayAt(now)) }),
  );
  return true;
}
