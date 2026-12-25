/** Timing and sizing constants that the whole app agrees on. */

/**
 * "Open anyway" inside a block lets you in for this long; then the block is
 * back (Focus, App block and Site block alike, like the 10 minutes after the
 * wait of a strict block). For an ordinary pause it is only the safety net for
 * when Android restarts ScreenLimit while the app is open: there, one pause
 * per opening counts (below).
 */
export const GRACE_WINDOW_MIN = 10;

/**
 * Out of an app and back within this time is the same visit: checking a
 * message halfway through does not bring a new pause, and does not start the
 * Scroll limit over (Geoff's rule of 2026-12-19, "one pause per opening").
 * The same minute `countOpens` uses to count how often an app was opened.
 */
export const SAME_VISIT_MS = 60_000;

/**
 * After a pause it stays quiet for at least this long. A limit that runs out a
 * minute after the pause on opening, or after "5 more minutes", waits for it:
 * two pauses right after each other feel like a fault (Geoff, 2026-12-25). Only
 * a block that begins still comes on the minute.
 */
export const QUIET_AFTER_PAUSE_MS = 5 * 60_000;

/** Budget warning threshold (CLAUDE.md "Key formulas"). */
export const BUDGET_WARN_RATIO = 0.8;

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
