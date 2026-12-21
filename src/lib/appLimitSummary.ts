import { tr, trCount } from '@/i18n';

import { timersTotal, type AppTimers } from './appTimers';
import { formatMinutes } from './format';

/** "3 apps · 2h a day": the App limit row in Settings and the Blocks tab say the same. */
export function appLimitSummary(timers: AppTimers): string {
  const count = Object.values(timers).filter((m) => m > 0).length;
  if (count === 0) return tr('Not set yet');
  return trCount(count, '{n} app · {limit} a day', '{n} apps · {limit} a day', { limit: formatMinutes(timersTotal(timers)) });
}
