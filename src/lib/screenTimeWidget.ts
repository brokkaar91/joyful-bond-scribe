import { tr } from '@/i18n';

import { formatDuration } from './format';
import type { DayUsage } from './usage';
import { dayInitials } from './week';

/**
 * What the screen-time widget shows (Geoff, 2026-12-13: ST1 and ST2), worked
 * out from the phone's own log. Pure, so it is tested without a phone.
 * `week` is the last seven days, oldest first, today last; `usual` is the
 * average of the complete days before today (0 when there are none yet).
 * The total is the whole phone, every app together as Android measures it
 * (Geoff, 2026-12-13), so the widget says so.
 */
export function screenTimeView(week: DayUsage[], usual: number) {
  const days = week.slice(-7);
  const today = days[days.length - 1]?.total ?? 0;
  const known = usual > 0;
  const diff = today - usual;
  const used = days.filter((d) => d.total > 0);
  const weekAvg = used.length ? Math.round(used.reduce((a, d) => a + d.total, 0) / used.length) : 0;
  const letters = dayInitials(days.map((d) => d.key));
  return {
    label: tr('Screen time'),
    /** Says plainly that this is every app together, not only the ones you chose. */
    scope: tr('Whole phone · today'),
    big: formatDuration(today),
    delta: !known
      ? ''
      : diff <= 0
        ? tr('▼ {n} min under your usual day', { n: Math.round(-diff) })
        : tr('▲ {n} min over your usual day', { n: Math.round(diff) }),
    /** The same, short, for the narrow column next to the week bars. */
    deltaShort: !known
      ? ''
      : diff <= 0
        ? tr('▼ {n} min', { n: Math.round(-diff) })
        : tr('▲ {n} min', { n: Math.round(diff) }),
    under: !known || diff <= 0,
    fill: known ? Math.min(1, today / usual) : 0,
    usualLabel: known ? tr('Usual day: {time}', { time: formatDuration(usual) }) : '',
    days: days.map((d, i) => ({ letter: letters[i] ?? '', minutes: d.total, today: i === days.length - 1 })),
    usual: known ? usual : 0,
    weekLabel: tr('Week: {time} a day', { time: formatDuration(weekAvg) }),
  };
}
