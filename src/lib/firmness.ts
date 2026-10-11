import type { BudgetState } from './budget';
import { tr, trCount } from '@/i18n';

/** SPEC.md §8. Set per control (Scroll / AI) in A5. */
export type Firmness = 'gentle' | 'balanced' | 'strict';

export type PauseShape = {
  /** How many 8-second rounds the shield fills: 1 = 8 s, 2 = 16 s, 3 = 24 s. */
  loops: number;
  /** Whether "Open anyway" must be held rather than tapped. */
  holdToOpen: boolean;
  /** Whether this pause should suggest turning the hard block on. */
  suggestHardBlock: boolean;
};

/** The longest pause per firmness, in rounds of 8 s. */
const MAX_LOOPS: Record<Firmness, number> = { gentle: 2, balanced: 3, strict: 4 };

/**
 * How long and how firm this pause is.
 *
 * The pause grows with every open of the same app today (Geoff, 2026-09-28,
 * after ScreenZen's growing wait): the first open today is the base length,
 * the second one round longer, the third and later two rounds longer, up to
 * the firmness's maximum. Tomorrow it starts short again.
 *
 * `priorOpensToday` counts this app's pauses earlier today, not this one.
 */
export function pauseShape(
  firmness: Firmness,
  budget: BudgetState,
  priorOpensToday: number,
): PauseShape {
  const overBudget = budget === 'over';
  const base = firmness === 'strict' ? (overBudget ? 3 : 2) : firmness === 'balanced' && overBudget ? 2 : 1;
  const growth = Math.min(firmness === 'gentle' ? 1 : 2, Math.max(0, priorOpensToday));
  return {
    loops: Math.min(MAX_LOOPS[firmness], base + growth),
    holdToOpen: firmness === 'strict' || (firmness === 'balanced' && overBudget),
    suggestHardBlock: firmness === 'strict' && overBudget,
  };
}

/** Total seconds the 8 runs for — used for the "2 loops · 16 s" pill. */
export function pauseSeconds(loops: number): number {
  return loops * 8;
}

export function loopPillLabel(loops: number): string {
  return trCount(loops, '{n} loop · {seconds} s', '{n} loops · {seconds} s', { seconds: pauseSeconds(loops) });
}

export const FIRMNESS_META: Record<Firmness, { label: string; description: string }> = {
  gentle: {
    get label() { return tr('Gentle'); },
    get description() { return tr('Short pause, easy to skip'); },
  },
  balanced: {
    get label() { return tr('Balanced'); },
    get description() { return tr('Pause plus a question once your app timers are used up'); },
  },
  // Shown as "Firm", so it is never mixed up with Strict mode (docs/DECISIONS.md, 2026-10-11).
  strict: {
    get label() { return tr('Firm'); },
    get description() { return tr('Longer pause, hold to open'); },
  },
};
