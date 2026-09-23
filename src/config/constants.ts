/** Timing and sizing constants that the whole app agrees on. */

/** One loop of the 8, in milliseconds. The name of the app is this number. */
export const LOOP_MS = 8000;
/** Breathe in for the first half of a loop, out for the second. */
export const HALF_LOOP_MS = LOOP_MS / 2;

/** Default 8 on the pause screen (SPEC.md §2 P1). */
export const FIG8_WIDTH = 180;
export const FIG8_HEIGHT = 272;

/** After "Open anyway" or an intention, no new pause for this app (SPEC.md §2). */
export const GRACE_WINDOW_MIN = 10;

/** Budget warning threshold (CLAUDE.md "Key formulas"). */
export const BUDGET_WARN_RATIO = 0.8;

/** Waking hours a day, used in the years projection. */
export const WAKING_HOURS_PER_DAY = 16;
/** Life expectancy used in the projection. */
export const PROJECTION_END_AGE = 80;

/** The think timer in T2. */
export const THINK_TIMER_SEC = 120;

/** Night variant of the pause screen starts at this hour (SPEC.md §2 P1n). */
export const NIGHT_MODE_START_HOUR = 22;

/** A fact is not shown again within this many days (SPEC.md §4 L1). */
export const FACT_COOLDOWN_DAYS = 7;

/** The lab explores for this many days before it mostly exploits (SPEC.md §10). */
export const LAB_LEARN_DAYS = 14;
/** Exploration rate once the learn phase is over. */
export const LAB_EXPLORE_RATE = 0.1;

/** Weekly report notification: Sunday 19:00 (SPEC.md §4 A7). */
export const WEEKLY_REPORT_WEEKDAY = 0; // Sunday, as Date#getDay()
export const WEEKLY_REPORT_HOUR = 19;
