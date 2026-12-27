import { GRACE_WINDOW_MIN } from '@/config/constants';

export type AppCategory = 'scroll' | 'ai' | 'other';

/**
 * One question per opening (Geoff, 2026-12-19): still in the same app, without
 * leaving it, means nothing new. Moving inside it (a new Reel, a profile) is
 * not opening it again; the clock of that visit takes over.
 */
export function staysInApp(insidePackage: string | null, packageName: string): boolean {
  return insidePackage !== null && insidePackage === packageName;
}

/** When the window ends that "Open anyway" gives (a website, Think first), or the minutes the user set there. */
export function graceUntil(now: Date, intentionMin?: number): Date {
  const minutes = intentionMin && intentionMin > 0 ? intentionMin : GRACE_WINDOW_MIN;
  return new Date(now.getTime() + minutes * 60_000);
}

/**
 * How long after our pause came up a foreground event is still part of the app
 * launch it interrupted, rather than the user leaving the pause.
 */
export const PAUSE_SETTLE_MS = 2000;

/**
 * Our own package is never reported, so any foreground event that arrives while
 * a pause is showing means the user went somewhere else (home, recents, a
 * notification) without choosing. Without this, that pause would count as
 * "still on screen" forever and no app would ever be paused again.
 */
export function isPauseAbandoned(shownAt: number | null, eventAt: number): boolean {
  return shownAt !== null && eventAt - shownAt > PAUSE_SETTLE_MS;
}
