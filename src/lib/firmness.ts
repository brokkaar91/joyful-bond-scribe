import type { BudgetState } from './budget';

/** SPEC.md §8. Set per control (Scroll / AI) in A5. */
export type Firmness = 'gentle' | 'balanced' | 'strict';

export type PauseShape = {
  /** How many times the 8 is travelled: 1 = 8 s, 2 = 16 s, 3 = 24 s. */
  loops: number;
  /** Whether P3 ("What are you looking for?") follows the 8. */
  askNeed: boolean;
  /** Whether "Open anyway" must be held rather than tapped. */
  holdToOpen: boolean;
  /** Whether this pause should suggest turning the hard block on. */
  suggestHardBlock: boolean;
};

/**
 * How long and how firm this pause is.
 *
 * `openCountToday` is the number of times this app has already been opened
 * today, used by Strict to ask the need question on every 3rd open.
 */
export function pauseShape(
  firmness: Firmness,
  budget: BudgetState,
  openCountToday: number,
): PauseShape {
  const overBudget = budget === 'over';

  switch (firmness) {
    case 'gentle':
      // Gentle never escalates, whatever the budget says.
      return { loops: 1, askNeed: false, holdToOpen: false, suggestHardBlock: false };

    case 'balanced':
      return {
        loops: overBudget ? 2 : 1,
        askNeed: overBudget,
        holdToOpen: overBudget,
        suggestHardBlock: false,
      };

    case 'strict':
      return {
        loops: overBudget ? 3 : 2,
        // Every 3rd open, and always once the budget is gone.
        askNeed: overBudget || openCountToday % 3 === 0,
        holdToOpen: true,
        suggestHardBlock: overBudget,
      };
  }
}

/** Total seconds the 8 runs for — used for the "2 loops · 16 s" pill. */
export function pauseSeconds(loops: number): number {
  return loops * 8;
}

export function loopPillLabel(loops: number): string {
  return `${loops} ${loops === 1 ? 'loop' : 'loops'} · ${pauseSeconds(loops)} s`;
}

export const FIRMNESS_META: Record<Firmness, { label: string; description: string }> = {
  gentle: { label: 'Gentle', description: 'Short pause, easy to skip' },
  balanced: { label: 'Balanced', description: 'Pause plus a question once your budget is gone' },
  strict: { label: 'Strict', description: 'Longer pause, hold to open' },
};
