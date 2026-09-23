import { BUDGET_WARN_RATIO } from '@/config/constants';

export type BudgetState = 'under' | 'warning' | 'over';

/**
 * Where the user stands against today's budget for their chosen apps.
 * `budgetMin === 0` means "measure a week first" (O4): there is no budget yet,
 * so nothing can be over it.
 */
export function budgetStatus(usedMin: number, budgetMin: number): BudgetState {
  if (budgetMin <= 0) return 'under';
  if (usedMin >= budgetMin) return 'over';
  if (usedMin >= budgetMin * BUDGET_WARN_RATIO) return 'warning';
  return 'under';
}

/** 0..1 for the budget ring on A1. Over budget clamps to a full ring. */
export function budgetProgress(usedMin: number, budgetMin: number): number {
  if (budgetMin <= 0) return 0;
  return Math.min(1, usedMin / budgetMin);
}

/** Minutes left, never negative. */
export function budgetRemaining(usedMin: number, budgetMin: number): number {
  return Math.max(0, budgetMin - usedMin);
}

/** Minutes past the budget, 0 while still under. Drives the hard-block rule. */
export function budgetOverrun(usedMin: number, budgetMin: number): number {
  if (budgetMin <= 0) return 0;
  return Math.max(0, usedMin - budgetMin);
}

/**
 * The budget suggestion in O4: about 20 % below the current daily average,
 * rounded down to a half hour and never below 30 minutes.
 */
export function suggestedBudget(currentDailyMin: number): number {
  return Math.max(30, Math.floor((currentDailyMin * 0.8) / 30) * 30);
}

/** The three chips around the suggestion, plus "Measure first" (value 0). */
export function budgetOptions(currentDailyMin: number): number[] {
  const s = suggestedBudget(currentDailyMin);
  return [s - 30, s, s + 30].filter((m) => m >= 30);
}
