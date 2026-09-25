import { budgetOverrun } from './budget';
import { addDays, inTimeWindow, startOfDay } from './day';

/**
 * The hard block (SPEC.md §7). Opt-in, off by default, and always escapable:
 * there is an emergency unlock, and we never use Device Admin or stop the user
 * uninstalling the app (CLAUDE.md rule 4).
 */
export type HardBlockTrigger = 'over-budget-1h' | 'after-23' | 'deep-pause' | 'always';

export type HardBlockFirmness = 'cooldown15' | 'until-rule-ends' | 'ask-circle';

export type HardBlockRule = {
  id: string;
  trigger: HardBlockTrigger;
  packages: string[];
  firmness: HardBlockFirmness;
  enabled: boolean;
  /**
   * Local midnight from which this version of the rule counts. Loosening a
   * rule only takes effect the next day; tightening is immediate.
   */
  effectiveFrom: number;
  /** Night rules run 23:00 → 07:00 by default. */
  fromHour?: number;
  toHour?: number;
};

export type HardBlockContext = {
  now: Date;
  packageName: string;
  budgetUsedMin: number;
  budgetMin: number;
  deepPauseActive: boolean;
  /** Set while a cooldown from a previous unlock is still running. */
  cooldownUntil?: Date | null;
};

/** Whether a rule is in force right now for this app. */
export function isRuleActive(rule: HardBlockRule, ctx: HardBlockContext): boolean {
  if (!rule.enabled) return false;
  if (ctx.now.getTime() < rule.effectiveFrom) return false;
  if (!rule.packages.includes(ctx.packageName)) return false;

  switch (rule.trigger) {
    case 'always':
      return true;
    case 'over-budget-1h':
      // An hour past the budget closes the app for the rest of the day.
      return budgetOverrun(ctx.budgetUsedMin, ctx.budgetMin) >= 60;
    case 'after-23':
      return inTimeWindow(ctx.now, rule.fromHour ?? 23, rule.toHour ?? 7);
    case 'deep-pause':
      return ctx.deepPauseActive;
  }
}

export function activeRule(rules: HardBlockRule[], ctx: HardBlockContext): HardBlockRule | null {
  if (ctx.cooldownUntil && ctx.cooldownUntil.getTime() > ctx.now.getTime()) {
    // A cooldown from an earlier unlock keeps the block on regardless.
    return rules.find((r) => isRuleActive(r, ctx)) ?? null;
  }
  return rules.find((r) => isRuleActive(r, ctx)) ?? null;
}

/**
 * Every app a switched-on rule covers, so detection watches it even when it
 * is not one of the chosen apps: a rule is a promise on its own.
 */
export function rulePackages(rules: HardBlockRule[]): Set<string> {
  return new Set(rules.filter((r) => r.enabled).flatMap((r) => r.packages));
}

/** When the block lifts, for the "Opens again in …" line on P6. */
export function opensAgainAt(rule: HardBlockRule, now: Date): Date {
  switch (rule.trigger) {
    case 'over-budget-1h':
      // The rest of the day: it lifts at the next local midnight.
      return startOfDay(addDays(now, 1));
    case 'after-23': {
      const to = rule.toHour ?? 7;
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), to, 0, 0, 0);
      return today.getTime() > now.getTime() ? today : addDays(today, 1);
    }
    case 'deep-pause':
    case 'always':
      return startOfDay(addDays(now, 1));
  }
}

const FIRMNESS_RANK: Record<HardBlockFirmness, number> = {
  cooldown15: 0,
  'until-rule-ends': 1,
  'ask-circle': 2,
};

/**
 * Apply a change to a rule. Tightening (enabling it, or making it firmer) takes
 * effect immediately; loosening only from the next local midnight, so the rule
 * cannot be switched off in a weak moment (SPEC.md §7).
 */
export function scheduleRuleChange(
  current: HardBlockRule,
  next: Omit<HardBlockRule, 'effectiveFrom'>,
  now: Date,
): HardBlockRule {
  const looser =
    (current.enabled && !next.enabled) ||
    FIRMNESS_RANK[next.firmness] < FIRMNESS_RANK[current.firmness] ||
    next.packages.length < current.packages.length;

  return {
    ...next,
    effectiveFrom: looser ? startOfDay(addDays(now, 1)).getTime() : now.getTime(),
  };
}

/** One emergency unlock a day, held for 5 seconds (SPEC.md §7). */
export const EMERGENCY_UNLOCK_HOLD_SEC = 5;
export const EMERGENCY_UNLOCKS_PER_DAY = 1;
/** How long an emergency unlock keeps the app open before the block returns. */
export const EMERGENCY_UNLOCK_MIN = 15;

export function canEmergencyUnlock(usedToday: number): boolean {
  return usedToday < EMERGENCY_UNLOCKS_PER_DAY;
}

/** Messages, calls, maps and banking are never blocked. */
export const NEVER_BLOCKED_CATEGORIES = ['phone', 'messaging', 'maps', 'banking'] as const;
