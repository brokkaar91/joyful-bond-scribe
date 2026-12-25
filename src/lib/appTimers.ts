import { yearsWonBack } from './years';

/**
 * App timers (Geoff, 2026-09-29: design GM1). Each chosen app gets its own
 * minutes a day; together they are the daily budget, and what they save
 * against the user's usual is the time back a week the onboarding promises.
 * Pure, so every figure on that screen is tested.
 */

export const TIMER_STEP_MIN = 5;
export const TIMER_MIN_MIN = 5;
export const TIMER_MAX_MIN = 240;
/** A timer for an app with no measured usage yet. */
export const TIMER_WITHOUT_DATA_MIN = 30;
/** The suggestion: about 30 % under the usual, to the nearest 5 minutes. */
const SUGGESTED_SHARE = 0.7;

/** Minutes a day per chosen app. 0 means: no limit for this one. */
export type AppTimers = Record<string, number>;

/**
 * The apps the total adds up: the ones with a limit. Time in an app without
 * one ("no limit on WhatsApp") must not use up the minutes of the others.
 * Without any limits per app (one daily total, from before they existed) every
 * chosen app counts.
 */
export function limitedApps(chosen: Iterable<string>, timers: AppTimers): Set<string> {
  const all = [...chosen];
  return new Set(Object.keys(timers).length > 0 ? all.filter((pkg) => (timers[pkg] ?? 0) > 0) : all);
}

/**
 * What an app is held to today: its own minutes, the one total for all apps
 * (old installs without limits per app), or nothing at all.
 */
export function limitFor(pkg: string, timers: AppTimers, totalMin: number): { scope: 'app' | 'all'; min: number } | null {
  const own = timers[pkg] ?? 0;
  if (own > 0) return { scope: 'app', min: own };
  if (Object.keys(timers).length > 0 || totalMin <= 0) return null;
  return { scope: 'all', min: totalMin };
}

/** The timers of only these apps. */
export function timersOf(timers: AppTimers, apps: ReadonlySet<string>): AppTimers {
  return Object.fromEntries(Object.entries(timers).filter(([pkg]) => apps.has(pkg)));
}

/**
 * The limit "an hour over my limit" goes by when only some apps count (free:
 * the free app). `total` is the limit now and `strict` the one that still holds
 * today, so a limit raised today stays the lower one until tomorrow here too.
 */
export function strictLimitOf(timers: AppTimers, counted: ReadonlySet<string>, total: number, strict: number): number {
  if (Object.keys(timers).length === 0) return strict;
  return Math.max(0, timersTotal(timersOf(timers, counted)) - Math.max(0, total - strict));
}

export function suggestedTimer(usualMin: number): number {
  if (usualMin <= 0) return TIMER_WITHOUT_DATA_MIN;
  const rounded = Math.round((usualMin * SUGGESTED_SHARE) / TIMER_STEP_MIN) * TIMER_STEP_MIN;
  return Math.min(TIMER_MAX_MIN, Math.max(TIMER_MIN_MIN, rounded));
}

/** One tap on − or +. */
export function stepTimer(min: number, direction: 1 | -1): number {
  const next = Math.round(min / TIMER_STEP_MIN) * TIMER_STEP_MIN + direction * TIMER_STEP_MIN;
  return Math.min(TIMER_MAX_MIN, Math.max(TIMER_MIN_MIN, next));
}

/** Suggested timers for these apps, keeping any the user already set. */
export function timersFor(packages: string[], usual: Record<string, number>, existing: AppTimers = {}): AppTimers {
  const out: AppTimers = {};
  for (const pkg of packages) out[pkg] = existing[pkg] ?? suggestedTimer(usual[pkg] ?? 0);
  return out;
}

/** The daily budget the timers add up to. */
export function timersTotal(timers: AppTimers): number {
  return Object.values(timers).reduce((sum, m) => sum + Math.max(0, m), 0);
}

export type TimeBack = {
  /** Minutes a day each app gives back: its usual minus its timer, never below 0. */
  perApp: Record<string, number>;
  daily: number;
  weekly: number;
  /** Hours a year. */
  yearlyHours: number;
  /** Years of waking life by 80 (CLAUDE.md years formula). */
  yearsBy80: number;
  /** The usual a day across these apps. */
  usualDaily: number;
  /** False when none of these apps has a measured usual: no time back to promise. */
  measured: boolean;
};

export function timeBackFromTimers(timers: AppTimers, usual: Record<string, number>, age: number): TimeBack {
  const perApp: Record<string, number> = {};
  let daily = 0;
  let usualDaily = 0;
  let measured = false;
  for (const [pkg, timer] of Object.entries(timers)) {
    // No limit: nothing promised for this app, and it is not part of the total.
    if (timer <= 0) continue;
    const u = Math.round(usual[pkg] ?? 0);
    if (u > 0) measured = true;
    usualDaily += u;
    perApp[pkg] = Math.max(0, u - timer);
    daily += perApp[pkg];
  }
  return {
    perApp,
    daily,
    weekly: daily * 7,
    yearlyHours: Math.round((daily * 365) / 60),
    yearsBy80: yearsWonBack(daily / 60, age),
    usualDaily,
    measured,
  };
}

/**
 * The timers after the chosen apps changed in Settings: a newly chosen app
 * gets a suggestion, one no longer chosen loses its timer (it would otherwise
 * keep counting in the daily budget), the rest stay as the user set them.
 */
export function syncTimers(chosen: string[], usual: Record<string, number>, existing: AppTimers): AppTimers {
  return timersFor(chosen, usual, existing);
}

export function sameTimers(a: AppTimers, b: AppTimers): boolean {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]);
}
