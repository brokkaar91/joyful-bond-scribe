import { tr } from '@/i18n';

import { addDays, dayKey } from './day';
import { nextWindow, type DeepPauseSchedule } from './deepPause';
import { formatClock, formatMinutes, weekdayName } from './format';
import type { AppNow, Grant } from './simple';

/** Pure logic of the trial's version Regels (docs/PROEF.md §4). */

const STEP = 5;
const MOST = 180;

/** One tap on − or +: five minutes, on fives; under five is no limit (0). */
export function stepMinutes(minutes: number, d: 1 | -1): number {
  const next = d > 0 ? Math.floor(minutes / STEP) * STEP + STEP : Math.ceil(minutes / STEP) * STEP - STEP;
  // Minutes above the most (set elsewhere) are never raised, and come down in fives.
  return d > 0 ? Math.max(minutes, Math.min(MOST, next)) : Math.max(0, next);
}

/**
 * Minutes left and minutes given today, of the apps that count. A Focus or a
 * block only closes the door for a while; the minutes are still there.
 */
export function dayLeft(rows: AppNow[]): { left: number; total: number } {
  let left = 0;
  let total = 0;
  for (const r of rows) {
    if (r.resting || typeof r.grant !== 'number') continue;
    total += r.grant;
    if (r.closed?.why !== 'not-today' && r.closed?.why !== 'closed') left += r.leftMin ?? 0;
  }
  return { left, total };
}

/** What the choice under "Is your time up?" shows. */
export function whenUpChoice(limited: { packageName: string; grant: Grant }[], closing: string[]): 'pause' | 'closed' | 'mixed' {
  const n = limited.filter((r) => closing.includes(r.packageName)).length;
  return n === 0 ? 'pause' : n === limited.length ? 'closed' : 'mixed';
}

/** What happens with this app, in a few words. `schedules`: the ones that count. */
export function appSummary(app: AppNow, schedules: DeepPauseSchedule[], now: Date): string {
  if (app.resting) return tr('Rests. Free covers 3 apps');
  if (app.grant === 'closed') return tr('Always closed');
  const parts = [typeof app.grant === 'number' ? tr('{time} a day', { time: formatMinutes(app.grant) }) : tr('Pause')];
  const block = windowsOf(schedules.filter((s) => s.packages.includes(app.packageName)), now)[0]?.win;
  if (block?.active) parts.push(tr('closed now'));
  else if (block && dayKey(block.start) === dayKey(now)) parts.push(tr('closes at {time}', { time: formatClock(block.start) }));
  return parts.join(' · ');
}

/** "Next: Bedtime at 22:30"; null when nothing is planned. */
export function nextLine(schedules: DeepPauseSchedule[], now: Date): string | null {
  const next = windowsOf(schedules, now).find((x) => !x.win.active);
  if (!next) return null;
  const at = next.win.start;
  const time = formatClock(at);
  const label = next.s.label;
  if (dayKey(at) === dayKey(now)) return tr('Next: {label} at {time}', { label, time });
  if (dayKey(at) === dayKey(addDays(now, 1))) return tr('Next: {label} tomorrow at {time}', { label, time });
  return tr('Next: {label} {day} at {time}', { label, day: weekdayName(at.getDay()), time });
}

function windowsOf(schedules: DeepPauseSchedule[], now: Date) {
  return schedules
    .flatMap((s) => {
      const win = nextWindow(s, now);
      return win ? [{ s, win }] : [];
    })
    .sort((a, b) => a.win.start.getTime() - b.win.start.getTime());
}
