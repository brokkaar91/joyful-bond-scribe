/**
 * What the Doomscroll pause tells late at night (Geoff, 2026-09-28: D3): what
 * stopping now means for the sleep before the alarm. (The landmarks next to the
 * distance went on 2026-10-13, with the other everyday comparisons.)
 */

/** Minutes until the alarm, if the user stops now. Null without an alarm in the next 14 hours. */
export function sleepLeftMin(now: Date, alarm: Date | null): number | null {
  if (!alarm) return null;
  const until = Math.floor((alarm.getTime() - now.getTime()) / 60_000);
  return until <= 0 || until > 14 * 60 ? null : until;
}
