import { GRACE_WINDOW_MIN } from '@/config/constants';
import type { BudgetState } from './budget';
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
  /** Opens of this app so far today, including this one. */
  openCountToday: number;
  /** When the grace window for this app ends, if one is running. */
  graceUntil?: Date | null;
  /** A hard-block rule is in force for this app right now (SPEC.md §7). */
  hardBlocked?: boolean;
  /** A Deep Pause session is running and covers this app (SPEC.md §6 F3). */
  deepPauseActive?: boolean;
  now: Date;
};

export type PauseDecision =
  | { kind: 'none'; reason: 'not-selected' | 'module-off' | 'grace' | 'other-app' }
  | { kind: 'pause'; shape: PauseShape; overBudget: boolean }
  | { kind: 'think-first'; shape: PauseShape }
  | { kind: 'hard-block'; source: 'rule' | 'deep-pause' };

/**
 * What PauseLoop8 should do when `packageName` comes to the foreground.
 *
 * Order matters: a hard block wins over everything, the grace window wins over
 * a new pause (otherwise the user would be paused again one second after they
 * chose to open), and an app the user never selected is never touched.
 */
export function decidePause(input: PauseInput): PauseDecision {
  const { category, selected, modules, now } = input;

  if (category === 'other') return { kind: 'none', reason: 'other-app' };
  if (!selected) return { kind: 'none', reason: 'not-selected' };

  // A hard block or an unbreakable Deep Pause replaces the pause entirely (P6).
  if (modules.hard && input.hardBlocked) return { kind: 'hard-block', source: 'rule' };
  if (modules.deep && input.deepPauseActive) return { kind: 'hard-block', source: 'deep-pause' };

  // "Open anyway" and intentions buy the user an uninterrupted window.
  if (input.graceUntil && input.graceUntil.getTime() > now.getTime()) {
    return { kind: 'none', reason: 'grace' };
  }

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
 * When the grace window ends after the user opens an app anyway, or sets an
 * intention (SPEC.md §2). An intention of 15 minutes means no pause for 15
 * minutes, not 10.
 */
export function graceUntil(now: Date, intentionMin?: number): Date {
  const minutes = intentionMin && intentionMin > 0 ? intentionMin : GRACE_WINDOW_MIN;
  return new Date(now.getTime() + minutes * 60_000);
}
