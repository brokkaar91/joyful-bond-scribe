import { GRACE_WINDOW_MIN } from '@/config/constants';
import type { BudgetState } from './budget';
import type { Closed } from './closed';
import { pauseShape, type Firmness, type PauseShape } from './firmness';

export type AppCategory = 'scroll' | 'ai' | 'other';

/** Everything the decision needs. Pure data — no database, no native calls. */
export type PauseInput = {
  packageName: string;
  category: AppCategory;
  /** The user picked this app in O4 / Settings → Apps. */
  selected: boolean;
  /** Module switches, already combined with the build-time flags. */
  modules: { scroll: boolean; ai: boolean; budget: boolean; hard: boolean; deep: boolean };
  firmness: { scroll: Firmness; ai: Firmness };
  budget: BudgetState;
  /** Pauses of this app earlier today, not counting this one; the pause grows with them. */
  openCountToday: number;
  /** When the grace window for this app ends, if one is running. */
  graceUntil?: Date | null;
  /** A hard-block rule is in force for this app right now (SPEC.md §7). */
  hardBlocked?: boolean;
  /** A Deep Pause session is running and covers this app (SPEC.md §6 F3). */
  deepPauseActive?: boolean;
  /** Closed by the user, with "Open anyway" as the way out (src/lib/closed.ts; the trial). */
  closed?: Closed | null;
  /** When an early open of a strict block (after its wait) runs out, if one is running. */
  unlockedUntil?: Date | null;
  now: Date;
};

export type PauseDecision =
  | { kind: 'none'; reason: 'not-selected' | 'module-off' | 'grace' | 'other-app' }
  | { kind: 'pause'; shape: PauseShape; overBudget: boolean }
  | { kind: 'think-first'; shape: PauseShape }
  | { kind: 'hard-block'; source: 'rule' | 'deep-pause' }
  /** The same block screen, but it can be opened anyway for ten minutes. */
  | ({ kind: 'closed' } & Closed);

/**
 * What ScreenLimit should do when `packageName` comes to the foreground.
 *
 * Order matters: a hard block wins over everything, the grace window wins over
 * a new pause (otherwise the user would be paused again one second after they
 * chose to open), and an app the user never selected is never touched.
 */
export function decidePause(input: PauseInput): PauseDecision {
  const { category, selected, modules, now } = input;

  if (category === 'other') return { kind: 'none', reason: 'other-app' };
  if (!selected) return { kind: 'none', reason: 'not-selected' };

  // Opening early after the wait is the way out of a hard block (CLAUDE.md rule 5): for
  // its duration the app opens without a block or a pause.
  if (input.unlockedUntil && input.unlockedUntil.getTime() > now.getTime()) {
    return { kind: 'none', reason: 'grace' };
  }

  // A hard block or an unbreakable Deep Pause replaces the pause entirely (P6).
  if (modules.hard && input.hardBlocked) return { kind: 'hard-block', source: 'rule' };
  if (modules.deep && input.deepPauseActive) return { kind: 'hard-block', source: 'deep-pause' };

  // "Open anyway" and intentions buy the user an uninterrupted window.
  if (input.graceUntil && input.graceUntil.getTime() > now.getTime()) {
    return { kind: 'none', reason: 'grace' };
  }

  // Closed goes before a pause, whatever kind of pause is switched on.
  if (input.closed) return { kind: 'closed', ...input.closed };

  const moduleOn = category === 'ai' ? modules.ai : modules.scroll;
  if (!moduleOn) return { kind: 'none', reason: 'module-off' };

  // The budget only escalates a pause when the Daily budget module is on.
  const budget: BudgetState = modules.budget ? input.budget : 'under';
  const firmness = category === 'ai' ? input.firmness.ai : input.firmness.scroll;
  const shape = pauseShape(firmness, budget, input.openCountToday);

  if (category === 'ai') return { kind: 'think-first', shape };
  return { kind: 'pause', shape, overBudget: budget === 'over' };
}

/**
 * One pause per opening (Geoff, 2026-12-19): still in the same app, without
 * leaving it, means no new pause. Moving inside it (a new Reel, a profile) is
 * not opening it again; the Scroll limit and a limit that runs out take over.
 */
export function staysInApp(insidePackage: string | null, packageName: string): boolean {
  return insidePackage !== null && insidePackage === packageName;
}

/**
 * When the grace window ends after the user opens an app anyway, or sets an
 * intention (SPEC.md §2). An intention of 15 minutes means no pause for 15
 * minutes, not 10.
 */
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

/** The longest hold on "open anyway" (Geoff, 2026-09-29: 9 s was too long). */
export const MAX_HOLD_SECONDS = 5;

/** Seconds to hold "open anyway": 3, then one more per extra loop, at most 5. */
export function holdSeconds(loops: number): number {
  return Math.min(MAX_HOLD_SECONDS, 2 + Math.max(1, loops));
}
