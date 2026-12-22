import { addDays, dayKey, startOfDay } from './day';
import type { DeepPauseSchedule } from './deepPause';
import type { AppTimers } from './appTimers';
import type { DayUsage, Interval } from './usage';

/**
 * A suggestion at the right moment (the trial, docs/PROEF.md §5): at most one
 * a week, on the home screen, from what this phone measured itself. Pure, so tested.
 */
export type Suggestion =
  | { kind: 'night'; packageName: string; /** Until when last night (ms); null when last night was not one of the late ones. */ until: number | null; nights: number }
  | { kind: 'easier'; packageName: string; from: number; to: number };

export type SuggestionState = {
  /** When the last one came up (ms), and the one itself while it is not answered. */
  shownAt: number;
  open: Suggestion | null;
  /** After "No": this kind stays away until then (ms). */
  quiet: Partial<Record<Suggestion['kind'], number>>;
};
export const NO_SUGGESTIONS: SuggestionState = { shownAt: 0, open: null, quiet: {} };

const DAY = 86_400_000;
const NIGHTS = 7;
const LATE_NIGHTS = 3;
const LATE_MINUTES = 10;
const EASY_DAYS = 5;
const EASY_SHARE = 0.7;
export const LESS_MINUTES = 10;
const LEAST_MINUTES = 5;
const WEEK_DAYS = 7;
const QUIET_DAYS = 28;

/** The nights that are over, newest first: from 23:00 to 06:00. */
export function pastNights(now: Date, count = NIGHTS): { from: number; to: number }[] {
  const today = startOfDay(now);
  const last = now.getHours() < 6 ? 1 : 0;
  return Array.from({ length: count }, (_, i) => {
    const morning = addDays(today, -last - i);
    const evening = addDays(morning, -1);
    return { from: new Date(evening).setHours(23, 0, 0, 0), to: new Date(morning).setHours(6, 0, 0, 0) };
  });
}

/** Whether a moment that is on closes the apps at 23:00, on any day. */
export function coversLate(schedules: DeepPauseSchedule[]): boolean {
  return schedules.some((s) => s.enabled && (s.fromHour > s.toHour ? s.fromHour <= 23 : s.fromHour <= 23 && s.toHour > 23));
}

export function nightSuggestion(intervals: Interval[], packages: string[], schedules: DeepPauseSchedule[], now: Date): Suggestion | null {
  if (coversLate(schedules)) return null;
  const nights = pastNights(now);
  let best: { packageName: string; until: number | null; nights: number; ms: number } | null = null;
  for (const pkg of packages) {
    const own = intervals.filter((iv) => iv.pkg === pkg);
    let late = 0;
    let ms = 0;
    let until: number | null = null;
    nights.forEach((night, i) => {
      let inNight = 0;
      let end = 0;
      for (const iv of own) {
        const from = Math.max(iv.start, night.from);
        const to = Math.min(iv.end, night.to);
        if (to <= from) continue;
        inNight += to - from;
        end = Math.max(end, to);
      }
      if (inNight < LATE_MINUTES * 60_000) return;
      late++;
      ms += inNight;
      if (i === 0) until = end;
    });
    if (late >= LATE_NIGHTS && (!best || ms > best.ms)) best = { packageName: pkg, until, nights: late, ms };
  }
  return best ? { kind: 'night', packageName: best.packageName, until: best.until, nights: best.nights } : null;
}

/** A limit someone stays well under gets ten minutes smaller, when the new one would have fitted those days too. */
export function easierSuggestion(days: DayUsage[], packages: string[], timers: AppTimers): Suggestion | null {
  const measured = days.slice(-WEEK_DAYS).filter((d) => d.total > 0);
  let best: { packageName: string; from: number; to: number; room: number } | null = null;
  for (const pkg of packages) {
    const from = timers[pkg] ?? 0;
    const to = from - LESS_MINUTES;
    if (to < LEAST_MINUTES) continue;
    const used = measured.map((d) => d.perPackage[pkg] ?? 0);
    // An app nobody opens has nothing to win.
    if (!used.some((m) => m >= 1)) continue;
    if (used.filter((m) => m < from * EASY_SHARE && m <= to).length < EASY_DAYS) continue;
    const room = from - used.reduce((a, b) => a + b, 0) / used.length;
    if (!best || room > best.room) best = { packageName: pkg, from, to, room };
  }
  return best ? { kind: 'easier', packageName: best.packageName, from: best.from, to: best.to } : null;
}

/** Whether a new one may be looked for: a week after the last. */
export function maySuggest(state: SuggestionState, now: number): boolean {
  return now - state.shownAt >= WEEK_DAYS * DAY;
}
export function kindAllowed(state: SuggestionState, kind: Suggestion['kind'], now: number): boolean {
  return (state.quiet[kind] ?? 0) <= now;
}

/** One that nobody answered goes by itself the next day, or as soon as it no longer fits. */
export function stillOpen(state: SuggestionState, now: Date, timers: AppTimers, schedules: DeepPauseSchedule[], packages: string[]): Suggestion | null {
  const s = state.open;
  if (!s || dayKey(new Date(state.shownAt)) !== dayKey(now) || !packages.includes(s.packageName)) return null;
  if (s.kind === 'night') return coversLate(schedules) ? null : s;
  return timers[s.packageName] === s.from ? s : null;
}

export function answered(state: SuggestionState, yes: boolean, now: number): SuggestionState {
  const quiet = state.open && !yes ? { ...state.quiet, [state.open.kind]: now + QUIET_DAYS * DAY } : state.quiet;
  return { ...state, open: null, quiet };
}
