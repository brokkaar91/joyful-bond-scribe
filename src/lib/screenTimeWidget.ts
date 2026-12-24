import { tr } from '@/i18n';

import { formatDuration } from './format';
import type { DayUsage } from './usage';
import { dayInitials } from './week';

/**
 * What the screen-time widget shows (Geoff, 2026-12-13: ST1 and ST2), worked
 * out from the phone's own log. Pure, so it is tested without a phone.
 * `week` is the last seven days, oldest first, today last; `usual` is the
 * average of the complete days before today (0 when there are none yet).
 * The total is every app together as Android measures it, not only the apps
 * you chose, so the widget calls it "Total screen time" (Geoff, 2026-12-24).
 */
export function screenTimeView(week: DayUsage[], usual: number) {
  const days = week.slice(-7);
  const today = days[days.length - 1]?.total ?? 0;
  const known = usual > 0;
  const diff = Math.round(today - usual);
  const gap = Math.abs(diff);
  // "34 min", and from an hour "5h 13m": early in the day the difference is large.
  const time = gap < 60 ? tr('{m} min', { m: gap }) : formatDuration(gap);
  const used = days.filter((d) => d.total > 0);
  const weekAvg = used.length ? Math.round(used.reduce((a, d) => a + d.total, 0) / used.length) : 0;
  const letters = dayInitials(days.map((d) => d.key));
  return {
    label: tr('Total screen time'),
    scope: tr('Today'),
    big: formatDuration(today),
    delta: !known
      ? ''
      : diff <= 0
        ? tr('▼ {time} under your usual day', { time })
        : tr('▲ {time} over your usual day', { time }),
    /** The same, short, for the narrow column next to the week bars. */
    deltaShort: !known ? '' : `${diff <= 0 ? '▼' : '▲'} ${time}`,
    under: !known || diff <= 0,
    fill: known ? Math.min(1, today / usual) : 0,
    usualLabel: known ? tr('Usual day: {time}', { time: formatDuration(usual) }) : '',
    days: days.map((d, i) => ({ letter: letters[i] ?? '', minutes: d.total, today: i === days.length - 1 })),
    usual: known ? usual : 0,
    weekLabel: tr('Week: {time} a day', { time: formatDuration(weekAvg) }),
  };
}

/**
 * Whether text of `size` dp fits in `room` dp, on one line or a few. A letter
 * is a bit under half as wide as it is tall (measured in Roboto, in our four
 * languages); over more lines, words never fill a line completely.
 */
export function fits(text: string, size: number, room: number, lines = 1): boolean {
  return text.length * size * 0.5 <= room * (lines === 1 ? 1 : lines * 0.9);
}
