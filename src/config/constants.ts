/** Timing and sizing constants that the whole app agrees on. */

/** "Open anyway" on a website that stays closed (and Think first) lets you in for this long. */
export const GRACE_WINDOW_MIN = 10;

/** Out of an app and back within this time is the same visit, when counting how often an app was opened (`countOpens`). */
export const SAME_VISIT_MS = 60_000;

/** Waking hours a day, used in the years projection. */
export const WAKING_HOURS_PER_DAY = 16;
/** Life expectancy used in the projection. */
export const PROJECTION_END_AGE = 80;

/** The think timer in T2. */
export const THINK_TIMER_SEC = 120;

/** Night variant of the pause screen starts at this hour (SPEC.md §2 P1n). */
// One evening for everything: 23:00 (Geoff, 2026-10-13).
export const NIGHT_MODE_START_HOUR = 23;

/** A fact is not shown again within this many days (SPEC.md §4 L1). */
export const FACT_COOLDOWN_DAYS = 7;

/** The lab explores for this many days before it mostly exploits (SPEC.md §10). */
export const LAB_LEARN_DAYS = 14;
/** Exploration rate once the learn phase is over. */
export const LAB_EXPLORE_RATE = 0.1;

/** Weekly report notification: Sunday 19:00 (SPEC.md §4 A7). */
export const WEEKLY_REPORT_WEEKDAY = 0; // Sunday, as Date#getDay()
export const WEEKLY_REPORT_HOUR = 19;
