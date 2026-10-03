import { budgetOverrun } from './budget';
import { addDays, inTimeWindow, startOfDay } from './day';

/**
 * The hard block (SPEC.md §7). Opt-in, off by default, and always escapable:
 * there is always a way out after a wait (the cooldown below), and we never use Device Admin or stop the user
 * uninstalling the app (CLAUDE.md rule 4).
 */
export type HardBlockTrigger = 'over-budget-1h' | 'after-23' | 'deep-pause' | 'always';

export type HardBlockFirmness = 'cooldown15' | 'until-rule-ends' | 'ask-circle';

/** What a rule says: its trigger, apps, firmness and hours. */
export type HardBlockRuleVersion = {
  trigger: HardBlockTrigger;
  packages: string[];
  firmness: HardBlockFirmness;
  enabled: boolean;
  /** Night rules run 23:00 → 07:00 by default. */
  fromHour?: number;
  toHour?: number;
};

export type HardBlockRule = HardBlockRuleVersion & {
  id: string;
  /**
   * Until this moment the versions in `previous` still hold as well. Loosening
   * a rule only takes effect the next day; tightening is immediate.
   */
  effectiveFrom: number;
  /**
   * The stricter versions the user loosened today. They keep holding next to
   * the new one until `effectiveFrom` (the next local midnight).
   */
  previous?: HardBlockRuleVersion[];
};

export type HardBlockContext = {
  now: Date;
  packageName: string;
  budgetUsedMin: number;
  budgetMin: number;
  deepPauseActive: boolean;
};

function versionActive(version: HardBlockRuleVersion, ctx: HardBlockContext): boolean {
  if (!version.enabled) return false;
  if (!version.packages.includes(ctx.packageName)) return false;

  switch (version.trigger) {
    case 'always':
      return true;
    case 'over-budget-1h':
      // An hour past the budget closes the app for the rest of the day.
      return budgetOverrun(ctx.budgetUsedMin, ctx.budgetMin) >= 60;
    case 'after-23':
      return inTimeWindow(ctx.now, version.fromHour ?? 23, version.toHour ?? 7);
    case 'deep-pause':
      return ctx.deepPauseActive;
  }
}

/** The loosened versions that still hold right now. */
export function pendingVersions(rule: HardBlockRule, now: Date): HardBlockRuleVersion[] {
  return now.getTime() < rule.effectiveFrom ? (rule.previous ?? []) : [];
}

/**
 * Whether a rule is in force right now for this app: the current version, or
 * a stricter one the user loosened today, which holds until midnight.
 */
export function isRuleActive(rule: HardBlockRule, ctx: HardBlockContext): boolean {
  return versionActive(rule, ctx) || pendingVersions(rule, ctx.now).some((v) => versionActive(v, ctx));
}

/** True while a rule, or a stricter version of it loosened today, is switched on. */
export function ruleInForce(rule: HardBlockRule, now: Date): boolean {
  return rule.enabled || pendingVersions(rule, now).some((v) => v.enabled);
}

export function activeRule(rules: HardBlockRule[], ctx: HardBlockContext): HardBlockRule | null {
  return rules.find((r) => isRuleActive(r, ctx)) ?? null;
}

/**
 * Every app a switched-on rule covers, so detection watches it even when it
 * is not one of the chosen apps: a rule is a promise on its own.
 */
export function rulePackages(rules: HardBlockRule[], now = new Date()): Set<string> {
  return new Set(
    rules.flatMap((r) =>
      [r, ...pendingVersions(r, now)].filter((v) => v.enabled).flatMap((v) => v.packages),
    ),
  );
}

function versionLiftsAt(version: HardBlockRuleVersion, now: Date): Date | null {
  switch (version.trigger) {
    case 'over-budget-1h':
      // The rest of the day: it lifts at the next local midnight.
      return startOfDay(addDays(now, 1));
    case 'after-23': {
      const to = version.toHour ?? 7;
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), to, 0, 0, 0);
      return today.getTime() > now.getTime() ? today : addDays(today, 1);
    }
    case 'deep-pause':
    case 'always':
      // No fixed end: it holds for as long as the block or the rule does.
      return null;
  }
}

/**
 * When the block lifts, for the "Opens again in …" line on P6; null when it
 * has no end of its own ("Always"). A version loosened today holds at most
 * until midnight.
 */
export function opensAgainAt(rule: HardBlockRule, now: Date): Date | null {
  const times: (Date | null)[] = [];
  // A night rule outside its hours is not what is blocking now.
  const nightIdle = rule.trigger === 'after-23' && !inTimeWindow(now, rule.fromHour ?? 23, rule.toHour ?? 7);
  if (rule.enabled && !nightIdle) times.push(versionLiftsAt(rule, now));
  for (const v of pendingVersions(rule, now)) {
    if (!v.enabled) continue;
    const at = versionLiftsAt(v, now);
    times.push(at && at.getTime() < rule.effectiveFrom ? at : new Date(rule.effectiveFrom));
  }
  if (times.length === 0) return null;
  if (times.some((t) => t === null)) return null;
  return new Date(Math.max(...times.map((t) => t!.getTime())));
}

const FIRMNESS_RANK: Record<HardBlockFirmness, number> = {
  cooldown15: 0,
  'until-rule-ends': 1,
  'ask-circle': 2,
};

/** The hours 0–23 a night window covers. */
function windowSet(fromHour: number, toHour: number): Set<number> {
  const out = new Set<number>();
  for (let h = fromHour, n = 0; n < ((toHour - fromHour + 24) % 24 || 24); h = (h + 1) % 24, n++) out.add(h);
  return out;
}

/**
 * True when `next` blocks less than `current` in any way: off, softer, an app
 * fewer, another trigger (only "Always" is stricter than every trigger), or
 * night hours that no longer cover the old ones.
 */
export function isLooser(current: HardBlockRuleVersion, next: HardBlockRuleVersion): boolean {
  if (!current.enabled) return false;
  if (!next.enabled) return true;
  if (FIRMNESS_RANK[next.firmness] < FIRMNESS_RANK[current.firmness]) return true;
  if (current.packages.some((p) => !next.packages.includes(p))) return true;
  if (next.trigger === 'always') return false;
  if (next.trigger !== current.trigger) return true;
  if (current.trigger === 'after-23') {
    const now = windowSet(next.fromHour ?? 23, next.toHour ?? 7);
    return [...windowSet(current.fromHour ?? 23, current.toHour ?? 7)].some((h) => !now.has(h));
  }
  return false;
}

function versionOf(rule: HardBlockRuleVersion): HardBlockRuleVersion {
  return {
    trigger: rule.trigger,
    packages: [...rule.packages],
    firmness: rule.firmness,
    enabled: rule.enabled,
    ...(rule.fromHour !== undefined ? { fromHour: rule.fromHour } : {}),
    ...(rule.toHour !== undefined ? { toHour: rule.toHour } : {}),
  };
}

/**
 * Apply a change to a rule. The new version holds at once, so tightening
 * (switching it on, making it firmer, adding apps) is immediate; every version
 * it loosens keeps holding next to it until the next local midnight, so the
 * rule cannot be switched off in a weak moment (SPEC.md §7).
 */
export function scheduleRuleChange(
  current: HardBlockRule,
  next: HardBlockRuleVersion & { id: string },
  now: Date,
): HardBlockRule {
  const holding = [versionOf(current), ...pendingVersions(current, now)];
  const kept = holding.filter((v) => isLooser(v, next));
  const unique = kept.filter((v, i) => kept.findIndex((w) => JSON.stringify(w) === JSON.stringify(v)) === i);
  const base = { ...versionOf(next), id: next.id };
  return unique.length > 0
    ? { ...base, effectiveFrom: startOfDay(addDays(now, 1)).getTime(), previous: unique }
    : { ...base, effectiveFrom: now.getTime(), previous: [] };
}

/**
 * The way out of a strict block (DECISIONS.md 2026-09-28, S2): wait first,
 * then the app opens for a short while. It replaces the 5-second hold, which
 * was too easy in a weak moment. An urge comes like a wave and usually fades
 * while you wait; a real need is still there afterwards. The wait grows with
 * each early open today (15, 30, then 60 minutes) and is 15 again tomorrow.
 * It is always possible, so no one is ever locked in (CLAUDE.md rule 5).
 */
export const COOLDOWN_STEPS_MIN = [15, 30, 60] as const;
/** How long the app stays open after the wait, before the block returns. */
export const EARLY_OPEN_MIN = 10;
/** A finished wait holds this long, so it cannot be saved up for later. */
export const COOLDOWN_READY_MIN = 30;

export type Cooldown = { startedAt: number; readyAt: number };

export type CooldownPhase =
  | { kind: 'none' }
  | { kind: 'waiting'; leftMs: number; progress: number }
  | { kind: 'ready' };

/** The wait before the next early open, after `earlyOpensToday` of them. */
export function cooldownMinutes(earlyOpensToday: number): number {
  const i = Math.min(Math.max(0, earlyOpensToday), COOLDOWN_STEPS_MIN.length - 1);
  return COOLDOWN_STEPS_MIN[i]!;
}

export function startCooldown(earlyOpensToday: number, now: number): Cooldown {
  return { startedAt: now, readyAt: now + cooldownMinutes(earlyOpensToday) * 60_000 };
}

/** Where a wait stands: not started (or long expired), running, or done. */
export function cooldownPhase(cooldown: Cooldown | null | undefined, now: number): CooldownPhase {
  // A clock set back before the start is treated as no wait at all.
  if (!cooldown || now < cooldown.startedAt) return { kind: 'none' };
  if (now < cooldown.readyAt) {
    const total = cooldown.readyAt - cooldown.startedAt;
    return { kind: 'waiting', leftMs: cooldown.readyAt - now, progress: total > 0 ? (now - cooldown.startedAt) / total : 1 };
  }
  if (now < cooldown.readyAt + COOLDOWN_READY_MIN * 60_000) return { kind: 'ready' };
  return { kind: 'none' };
}

/** Messages, calls, maps and banking are never blocked. */
export const NEVER_BLOCKED_CATEGORIES = ['phone', 'messaging', 'maps', 'banking'] as const;

/**
 * The emergency open (Geoff, 2026-10-03): for a real need that cannot wait
 * 15 minutes — a ticket, a code, a route someone sent. It opens the app
 * straight away for EMERGENCY_OPEN_MIN minutes, a few times a week, after a
 * hold so it is never a reflex. It does not make the next wait longer.
 */
export const EMERGENCY_PER_WEEK = 3;
export const EMERGENCY_OPEN_MIN = 10;
const WEEK_MS = 7 * 24 * 60 * 60_000;

/** The emergency opens of the last 7 days, oldest first. Later ones (a clock set back) are dropped too. */
export function recentEmergencies(usedAt: readonly number[], now: number): number[] {
  return usedAt.filter((at) => at > now - WEEK_MS && at <= now).sort((a, b) => a - b);
}

export function emergenciesLeft(usedAt: readonly number[], now: number): number {
  return Math.max(0, EMERGENCY_PER_WEEK - recentEmergencies(usedAt, now).length);
}

/** When the next emergency open comes back, or null when one is left now. */
export function nextEmergencyAt(usedAt: readonly number[], now: number): number | null {
  const recent = recentEmergencies(usedAt, now);
  if (recent.length < EMERGENCY_PER_WEEK) return null;
  return recent[recent.length - EMERGENCY_PER_WEEK]! + WEEK_MS;
}
