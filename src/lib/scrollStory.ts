/**
 * What the Doomscroll pause tells late at night (Geoff, 2026-09-28: D3): what
 * stopping now means for the sleep before the alarm. (The landmarks next to the
 * distance went on 2026-10-13, with the other everyday comparisons.)
 */

export type SleepStory = { stopNowMin: number; laterMin: number };

/**
 * Sleep before the alarm if the user stops now, and if they keep going for as
 * long again as they already did. Null without an alarm in the next 14 hours.
 */
export function sleepStory(now: Date, alarm: Date | null, minutesSoFar: number): SleepStory | null {
  if (!alarm) return null;
  const until = Math.floor((alarm.getTime() - now.getTime()) / 60_000);
  if (until <= 0 || until > 14 * 60) return null;
  return { stopNowMin: until, laterMin: Math.max(0, until - Math.max(0, minutesSoFar)) };
}
