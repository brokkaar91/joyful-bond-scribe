import { budgetOverrun } from './budget';
import { atHour, inTimeWindow } from './day';
import { isScheduleActive, nextWindow, type DeepPauseSchedule } from './deepPause';
import { pendingVersions, type HardBlockRule, type HardBlockRuleVersion } from './hardBlock';

/**
 * The next moment something has to happen for an app that is open right now
 * (Geoff, 2026-12-21, the audit). Opening an app is one moment to decide; but a
 * block can also begin, or the ten minutes inside a block can end, while the
 * user is already in it. Without this, both only took effect on the next
 * opening, and the screen's own promise ("it closes again after 10 minutes")
 * was not kept. Pure, so it is tested without a phone.
 */
export type Stop = {
  at: number;
  /** 'block': a block or strict rule begins, or lets no longer in. 'limit': the App limit or Daily limit runs out. */
  why: 'limit' | 'block';
};

/** The next time the local clock shows this hour (22.5 is 22:30). */
function nextAtHour(now: Date, hour: number): number {
  const today = atHour(now, hour).getTime();
  return today > now.getTime() ? today : atHour(now, hour, 1).getTime();
}

function ruleStart(v: HardBlockRuleVersion, p: { packageName: string; now: Date; usedMin: number; strictBudgetMin: number }): number | null {
  if (!v.enabled || !v.packages.includes(p.packageName)) return null;
  switch (v.trigger) {
    case 'after-23': {
      const from = v.fromHour ?? 23;
      return inTimeWindow(p.now, from, v.toHour ?? 7) ? null : nextAtHour(p.now, from);
    }
    case 'over-budget-1h': {
      if (p.strictBudgetMin <= 0 || budgetOverrun(p.usedMin, p.strictBudgetMin) >= 60) return null;
      return p.now.getTime() + (p.strictBudgetMin + 60 - p.usedMin) * 60_000;
    }
    case 'deep-pause':
    case 'always':
      // "During a block" follows the block itself; "Always" has no beginning.
      return null;
  }
}

/**
 * When a block next starts to count for this app, or null when nothing is
 * coming. `windowUntil`: the end of the ten minutes the user was let into a
 * running block, if they were.
 */
export function nextBlockAt(p: {
  packageName: string;
  now: Date;
  /** Only the schedules that run (Premium taken into account). */
  schedules: DeepPauseSchedule[];
  /** The strict rules, or none while Strict mode is off. */
  rules: HardBlockRule[];
  windowUntil: number | null;
  /** Minutes today in all chosen apps, and the limit the strict rule holds to. */
  usedMin: number;
  strictBudgetMin: number;
}): number | null {
  const times: number[] = [];
  const nowMs = p.now.getTime();
  if (p.windowUntil !== null && p.windowUntil > nowMs) times.push(p.windowUntil);
  for (const s of p.schedules) {
    if (!s.enabled || !s.packages.includes(p.packageName) || isScheduleActive(s, p.now)) continue;
    const start = nextWindow(s, p.now)?.start.getTime();
    if (start !== undefined && start > nowMs) times.push(start);
  }
  for (const r of p.rules) {
    for (const v of [r as HardBlockRuleVersion, ...pendingVersions(r, p.now)]) {
      const at = ruleStart(v, p);
      if (at !== null && at > nowMs) times.push(at);
    }
  }
  return times.length > 0 ? Math.min(...times) : null;
}

/**
 * When the limit's pause comes: as it runs out, but never before `quietUntil`
 * (five minutes after the last pause). One that ran out while it waited for
 * that has no minutes left to count from, so it keeps the time it had.
 */
export function limitStopAt(endsAt: number | null, quietUntil: number, before: Stop | null): number | null {
  if (endsAt !== null) return Math.max(endsAt, quietUntil);
  return before?.why === 'limit' ? before.at : null;
}

/** The first of the two; a block goes before a limit when they fall together. */
export function firstStop(blockAt: number | null, limitAt: number | null): Stop | null {
  if (blockAt === null && limitAt === null) return null;
  if (limitAt === null || (blockAt !== null && blockAt <= limitAt)) return { at: blockAt!, why: 'block' };
  return { at: limitAt, why: 'limit' };
}
