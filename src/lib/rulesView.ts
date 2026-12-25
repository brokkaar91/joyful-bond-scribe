import { tr } from '@/i18n';

import { addDays, dayKey } from './day';
import { nextWindow, type DeepPauseSchedule } from './deepPause';
import { formatClock, formatMinutes, weekdayName } from './format';

/** The short sentences on Today and Rules (docs/EENVOUDIG.md). Pure, so they are tested. */

function windowsOf(schedules: DeepPauseSchedule[], now: Date) {
  return schedules
    .filter((s) => s.enabled)
    .flatMap((s) => {
      const win = nextWindow(s, now);
      return win ? [{ s, win }] : [];
    })
    .sort((a, b) => a.win.start.getTime() - b.win.start.getTime());
}

/** What comes next: "Bedtime · 22:30". A block that runs now goes first; null when nothing is planned. */
export function comingUp(schedules: DeepPauseSchedule[], now: Date): { label: string; when: string; active: boolean } | null {
  const all = windowsOf(schedules, now);
  const active = all.find((x) => x.win.active);
  if (active) return { label: active.s.label, when: tr('on until {time}', { time: formatClock(active.win.end) }), active: true };
  const next = all[0];
  if (!next) return null;
  const at = next.win.start;
  const time = formatClock(at);
  const when =
    dayKey(at) === dayKey(now)
      ? tr('starts at {time}', { time })
      : dayKey(at) === dayKey(addDays(now, 1))
        ? tr('starts tomorrow at {time}', { time })
        : tr('starts {day} at {time}', { day: weekdayName(at.getDay()), time });
  return { label: next.s.label, when, active: false };
}

/** Everything that holds for one app, in a few words: "30 min a day · closed at 22:30". */
export function appLine(app: { pkg: string; paused: boolean; limit: number; doneUntil?: number }, schedules: DeepPauseSchedule[], now: Date): string {
  if (!app.paused) return tr('Resting · needs Premium');
  if (app.doneUntil && app.doneUntil > now.getTime()) return tr('Done for today · until {time}', { time: formatClock(new Date(app.doneUntil)) });
  // Every app here gets a pause, so that is only said when nothing else holds.
  const parts: string[] = [];
  if (app.limit > 0) parts.push(tr('{limit} a day', { limit: formatMinutes(app.limit) }));
  const block = windowsOf(schedules.filter((s) => s.packages.includes(app.pkg)), now)[0]?.win;
  if (block?.active) parts.push(tr('closed now'));
  else if (block && dayKey(block.start) === dayKey(now)) parts.push(tr('closed at {time}', { time: formatClock(block.start) }));
  return parts.length > 0 ? parts.join(' · ') : tr('Pause');
}

/** The same block with this app in it, or without it. A block without apps would do nothing, so it goes off. */
export function withApp(s: DeepPauseSchedule, pkg: string, on: boolean): DeepPauseSchedule {
  const rest = s.packages.filter((p) => p !== pkg);
  const packages = on ? [...rest, pkg] : rest;
  return { ...s, packages, enabled: on ? true : s.enabled && packages.length > 0 };
}
