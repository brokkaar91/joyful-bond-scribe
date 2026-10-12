import type { Interval } from './usage';

/**
 * "Last night you were on TikTok until 00:48" (onboarding NO3/NO9, Geoff
 * 2026-10-06). Read from Android's own log, never guessed. Pure, so tested.
 *
 * The night is 21:00 until 05:00. Before 05:00 the night that counts is the
 * one before (the one now running is not over yet). Only a pull app counts
 * (Instagram, TikTok…: not a podcast app or the alarm), and only when it was
 * still open after 23:00; earlier than that is not a late night.
 */
export const NIGHT_FROM_HOUR = 21;
export const NIGHT_UNTIL_HOUR = 5;
export const LATE_FROM_HOUR = 23;

export type LateNight = { pkg: string; end: number };

/** The night that ended most recently: from 21:00 the day before to 05:00. */
export function lastNightWindow(now: Date): { start: number; late: number; end: number } {
  const end = new Date(now);
  if (now.getHours() < NIGHT_UNTIL_HOUR) end.setDate(end.getDate() - 1);
  end.setHours(NIGHT_UNTIL_HOUR, 0, 0, 0);
  const start = new Date(end);
  start.setDate(start.getDate() - 1);
  start.setHours(NIGHT_FROM_HOUR, 0, 0, 0);
  const late = new Date(start);
  late.setHours(LATE_FROM_HOUR, 0, 0, 0);
  return { start: start.getTime(), late: late.getTime(), end: end.getTime() };
}

/** The pull app that was open latest last night, if that was after 23:00. */
export function lateNight(intervals: Interval[], isPull: (pkg: string) => boolean, now: Date): LateNight | null {
  const night = lastNightWindow(now);
  let best: LateNight | null = null;
  for (const iv of intervals) {
    if (!isPull(iv.pkg)) continue;
    if (iv.end <= night.start || iv.start >= night.end) continue;
    const end = Math.min(iv.end, night.end);
    if (end <= night.late) continue;
    if (!best || end > best.end) best = { pkg: iv.pkg, end };
  }
  return best;
}
