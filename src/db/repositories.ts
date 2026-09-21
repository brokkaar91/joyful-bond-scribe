import { dayKey, lastDays, splitByDay, startOfDay } from '@/lib/day';
import { initialArms, LAB_ARM_IDS, type LabArm, type LabArmId } from '@/lib/lab';
import type { HardBlockFirmness, HardBlockRule, HardBlockTrigger } from '@/lib/hardBlock';
import type { AppCategory } from '@/lib/pauseDecision';
import type { Firmness } from '@/lib/firmness';

import { getDb } from './index';

/* ------------------------------------------------------------------ apps */

export type AppRow = { package: string; label: string; category: AppCategory; selected: boolean };

export async function upsertApp(app: AppRow): Promise<void> {
  await getDb().runAsync(
    `INSERT INTO apps (package, label, category, selected) VALUES (?, ?, ?, ?)
     ON CONFLICT(package) DO UPDATE SET label = excluded.label,
       category = excluded.category, selected = excluded.selected`,
    [app.package, app.label, app.category, app.selected ? 1 : 0],
  );
}

export async function listApps(): Promise<AppRow[]> {
  const rows = await getDb().getAllAsync<{
    package: string;
    label: string;
    category: AppCategory;
    selected: number;
  }>('SELECT * FROM apps ORDER BY label');
  return rows.map((r) => ({ ...r, selected: r.selected === 1 }));
}

export async function selectedApps(): Promise<AppRow[]> {
  return (await listApps()).filter((a) => a.selected);
}

export async function getApp(packageName: string): Promise<AppRow | null> {
  const r = await getDb().getFirstAsync<{
    package: string;
    label: string;
    category: AppCategory;
    selected: number;
  }>('SELECT * FROM apps WHERE package = ?', [packageName]);
  return r ? { ...r, selected: r.selected === 1 } : null;
}

/* ---------------------------------------------------------- usage events */

/**
 * Record a finished foreground stretch. A session that crosses midnight is
 * stored once per day it touches, so daily totals never double-count and never
 * lose the minutes on either side of the boundary.
 */
export async function recordUsage(packageName: string, start: Date, end: Date): Promise<void> {
  const slices = splitByDay(start, end);
  if (slices.length === 0) return;
  const db = getDb();
  let cursor = start.getTime();
  await db.withTransactionAsync(async () => {
    for (const slice of slices) {
      const sliceEnd = cursor + slice.ms;
      await db.runAsync(
        'INSERT INTO usage_events (package, start, end, day_key) VALUES (?, ?, ?, ?)',
        [packageName, cursor, sliceEnd, slice.key],
      );
      cursor = sliceEnd;
    }
  });
}

/** Minutes per package for one local day. */
export async function usageForDay(date: Date): Promise<Record<string, number>> {
  const rows = await getDb().getAllAsync<{ package: string; ms: number }>(
    `SELECT package, SUM(COALESCE(end, ?) - start) AS ms
       FROM usage_events WHERE day_key = ? GROUP BY package`,
    [Date.now(), dayKey(date)],
  );
  const out: Record<string, number> = {};
  for (const r of rows) out[r.package] = Math.round(r.ms / 60_000);
  return out;
}

/** Minutes used today across the apps the user selected — the budget number. */
export async function selectedUsageMinutesToday(now = new Date()): Promise<number> {
  const [usage, apps] = await Promise.all([usageForDay(now), selectedApps()]);
  return apps.reduce((total, a) => total + (usage[a.package] ?? 0), 0);
}

/** Per-day, per-package minutes for the last `n` days (A2, O4, reports). */
export async function usageForLastDays(
  n: number,
  now = new Date(),
): Promise<{ key: string; perPackage: Record<string, number>; total: number }[]> {
  const days = lastDays(n, now);
  const first = days[0];
  if (!first) return [];
  const rows = await getDb().getAllAsync<{ day_key: string; package: string; ms: number }>(
    `SELECT day_key, package, SUM(COALESCE(end, ?) - start) AS ms
       FROM usage_events WHERE day_key >= ? GROUP BY day_key, package`,
    [Date.now(), first.key],
  );
  return days.map((d) => {
    const perPackage: Record<string, number> = {};
    let total = 0;
    for (const r of rows.filter((x) => x.day_key === d.key)) {
      const min = Math.round(r.ms / 60_000);
      perPackage[r.package] = min;
      total += min;
    }
    return { key: d.key, perPackage, total };
  });
}

/**
 * The 7-day daily average used by the budget suggestion (O4) and the years
 * projection (O4b). Days with no data at all are left out rather than counted
 * as zero, so a fresh install does not halve the user's real average.
 */
export async function dailyAverageMinutes(days = 7, now = new Date()): Promise<number> {
  const rows = await usageForLastDays(days, now);
  const withData = rows.filter((r) => r.total > 0);
  if (withData.length === 0) return 0;
  return Math.round(withData.reduce((a, r) => a + r.total, 0) / withData.length);
}

/* ---------------------------------------------------------------- pauses */

export type PauseOutcome = 'let-go' | 'opened' | 'alternative' | 'intention' | 'blocked';

export type PauseRow = {
  id?: number;
  package: string;
  ts: number;
  arm: LabArmId | null;
  firmness: Firmness;
  loops: number;
  outcome: PauseOutcome | null;
  need: string | null;
  alternative: string | null;
  intentionMin: number | null;
  openDurationMs: number | null;
};

export async function insertPause(p: Omit<PauseRow, 'id'>): Promise<number> {
  const res = await getDb().runAsync(
    `INSERT INTO pauses (package, ts, day_key, arm, firmness, loops, outcome, need, alternative, intention_min, open_duration_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      p.package,
      p.ts,
      dayKey(new Date(p.ts)),
      p.arm,
      p.firmness,
      p.loops,
      p.outcome,
      p.need,
      p.alternative,
      p.intentionMin,
      p.openDurationMs,
    ],
  );
  return res.lastInsertRowId;
}

export async function updatePauseOutcome(
  id: number,
  patch: Partial<Pick<PauseRow, 'outcome' | 'need' | 'alternative' | 'intentionMin' | 'openDurationMs'>>,
): Promise<void> {
  await getDb().runAsync(
    `UPDATE pauses SET
       outcome = COALESCE(?, outcome),
       need = COALESCE(?, need),
       alternative = COALESCE(?, alternative),
       intention_min = COALESCE(?, intention_min),
       open_duration_ms = COALESCE(?, open_duration_ms)
     WHERE id = ?`,
    [
      patch.outcome ?? null,
      patch.need ?? null,
      patch.alternative ?? null,
      patch.intentionMin ?? null,
      patch.openDurationMs ?? null,
      id,
    ],
  );
}

/** How many times this app has been opened today — Strict asks every 3rd. */
export async function openCountToday(packageName: string, now = new Date()): Promise<number> {
  const r = await getDb().getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM pauses WHERE package = ? AND day_key = ?',
    [packageName, dayKey(now)],
  );
  return r?.n ?? 0;
}

export type PauseStats = { total: number; letGo: number; alternatives: number };

export async function pauseStatsForDay(now = new Date()): Promise<PauseStats> {
  const r = await getDb().getFirstAsync<{ total: number; letGo: number; alt: number }>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN outcome = 'let-go' THEN 1 ELSE 0 END) AS letGo,
            SUM(CASE WHEN outcome = 'alternative' THEN 1 ELSE 0 END) AS alt
       FROM pauses WHERE day_key = ?`,
    [dayKey(now)],
  );
  return { total: r?.total ?? 0, letGo: r?.letGo ?? 0, alternatives: r?.alt ?? 0 };
}

/** The need answers behind "Why you reach" (A2 §7 and the weekly report). */
export async function needCounts(sinceDayKey: string): Promise<Record<string, number>> {
  const rows = await getDb().getAllAsync<{ need: string; n: number }>(
    'SELECT need, COUNT(*) AS n FROM pauses WHERE need IS NOT NULL AND day_key >= ? GROUP BY need',
    [sinceDayKey],
  );
  const out: Record<string, number> = {};
  for (const r of rows) out[r.need] = r.n;
  return out;
}

/* --------------------------------------------------------------- budgets */

export async function setBudget(budgetMin: number, date = new Date()): Promise<void> {
  await getDb().runAsync(
    `INSERT INTO budgets (day_key, budget_min) VALUES (?, ?)
     ON CONFLICT(day_key) DO UPDATE SET budget_min = excluded.budget_min`,
    [dayKey(date), budgetMin],
  );
}

/**
 * Today's budget. Budgets are stored per day so a change is a fact about a day,
 * not a retroactive rewrite of the week; if today has no row we carry the most
 * recent one forward.
 */
export async function getBudget(date = new Date()): Promise<number> {
  const r = await getDb().getFirstAsync<{ budget_min: number }>(
    'SELECT budget_min FROM budgets WHERE day_key <= ? ORDER BY day_key DESC LIMIT 1',
    [dayKey(date)],
  );
  return r?.budget_min ?? 0;
}

/* ----------------------------------------------------------------- goals */

export async function setGoal(goal: string, minis: string[], chosenMini: string | null): Promise<void> {
  await getDb().runAsync(
    `INSERT INTO goals (goal, mini_versions, chosen_mini) VALUES (?, ?, ?)
     ON CONFLICT(goal) DO UPDATE SET mini_versions = excluded.mini_versions,
       chosen_mini = excluded.chosen_mini`,
    [goal, JSON.stringify(minis), chosenMini],
  );
}

export async function removeGoal(goal: string): Promise<void> {
  await getDb().runAsync('DELETE FROM goals WHERE goal = ?', [goal]);
}

export async function listGoals(): Promise<{ goalKey: string; minis: string[]; mini: string }[]> {
  const rows = await getDb().getAllAsync<{
    goal: string;
    mini_versions: string;
    chosen_mini: string | null;
  }>('SELECT * FROM goals');
  return rows.map((r) => {
    const minis = safeParseArray(r.mini_versions);
    return { goalKey: r.goal, minis, mini: r.chosen_mini ?? minis[0] ?? '' };
  });
}

/* ------------------------------------------------------------ facts seen */

export async function markFactSeen(factId: string, at = new Date()): Promise<void> {
  await getDb().runAsync('INSERT INTO facts_seen (fact_id, seen_at) VALUES (?, ?)', [
    factId,
    at.getTime(),
  ]);
}

export async function listFactsSeen(sinceDays = 14): Promise<{ id: string; seenAt: number }[]> {
  const since = startOfDay(new Date()).getTime() - sinceDays * 24 * 60 * 60 * 1000;
  const rows = await getDb().getAllAsync<{ fact_id: string; seen_at: number }>(
    'SELECT fact_id, seen_at FROM facts_seen WHERE seen_at >= ?',
    [since],
  );
  return rows.map((r) => ({ id: r.fact_id, seenAt: r.seen_at }));
}

/* ------------------------------------------------------------- lab arms */

export async function loadLabArms(): Promise<LabArm[]> {
  const rows = await getDb().getAllAsync<{ id: LabArmId; alpha: number; beta: number }>(
    'SELECT * FROM lab_arms',
  );
  if (rows.length === 0) {
    const arms = initialArms();
    await saveLabArms(arms);
    return arms;
  }
  // A new arm added in a later release must not be missing from an old install.
  const byId = new Map(rows.map((r) => [r.id, r]));
  return LAB_ARM_IDS.map((id) => byId.get(id) ?? { id, alpha: 1, beta: 1 });
}

export async function saveLabArms(arms: LabArm[]): Promise<void> {
  const db = getDb();
  await db.withTransactionAsync(async () => {
    for (const a of arms) {
      await db.runAsync(
        `INSERT INTO lab_arms (id, alpha, beta) VALUES (?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET alpha = excluded.alpha, beta = excluded.beta`,
        [a.id, a.alpha, a.beta],
      );
    }
  });
}

/* -------------------------------------------------------- hard block */

export async function listHardBlockRules(): Promise<HardBlockRule[]> {
  const rows = await getDb().getAllAsync<{
    id: string;
    trigger_type: HardBlockTrigger;
    packages: string;
    firmness: HardBlockFirmness;
    enabled: number;
    effective_from: number;
    from_hour: number | null;
    to_hour: number | null;
  }>('SELECT * FROM hard_block_rules');
  return rows.map((r) => ({
    id: r.id,
    trigger: r.trigger_type,
    packages: safeParseArray(r.packages),
    firmness: r.firmness,
    enabled: r.enabled === 1,
    effectiveFrom: r.effective_from,
    ...(r.from_hour !== null ? { fromHour: r.from_hour } : {}),
    ...(r.to_hour !== null ? { toHour: r.to_hour } : {}),
  }));
}

export async function saveHardBlockRule(rule: HardBlockRule): Promise<void> {
  await getDb().runAsync(
    `INSERT INTO hard_block_rules (id, trigger_type, packages, firmness, enabled, effective_from, from_hour, to_hour)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET trigger_type = excluded.trigger_type,
       packages = excluded.packages, firmness = excluded.firmness,
       enabled = excluded.enabled, effective_from = excluded.effective_from,
       from_hour = excluded.from_hour, to_hour = excluded.to_hour`,
    [
      rule.id,
      rule.trigger,
      JSON.stringify(rule.packages),
      rule.firmness,
      rule.enabled ? 1 : 0,
      rule.effectiveFrom,
      rule.fromHour ?? null,
      rule.toHour ?? null,
    ],
  );
}

export async function emergencyUnlocksToday(now = new Date()): Promise<number> {
  const r = await getDb().getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM emergency_unlocks WHERE day_key = ?',
    [dayKey(now)],
  );
  return r?.n ?? 0;
}

export async function recordEmergencyUnlock(now = new Date()): Promise<void> {
  await getDb().runAsync('INSERT INTO emergency_unlocks (day_key, used_at) VALUES (?, ?)', [
    dayKey(now),
    now.getTime(),
  ]);
}

/* -------------------------------------------------------------- nudges */

export async function recordNudge(trigger: string, now = new Date()): Promise<void> {
  await getDb().runAsync(
    'INSERT INTO nudges_sent (day_key, sent_at, trigger_type) VALUES (?, ?, ?)',
    [dayKey(now), now.getTime(), trigger],
  );
}

export async function nudgesToday(now = new Date()): Promise<{ count: number; lastSentAt: Date | null }> {
  const r = await getDb().getFirstAsync<{ n: number; last: number | null }>(
    'SELECT COUNT(*) AS n, MAX(sent_at) AS last FROM nudges_sent WHERE day_key = ?',
    [dayKey(now)],
  );
  return { count: r?.n ?? 0, lastSentAt: r?.last ? new Date(r.last) : null };
}

/* ------------------------------------------------------------ settings */

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const r = await getDb().getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    [key],
  );
  if (!r) return fallback;
  try {
    return JSON.parse(r.value) as T;
  } catch {
    return fallback;
  }
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await getDb().runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, JSON.stringify(value)],
  );
}

/* ------------------------------------------------------ weekly reports */

export async function saveWeeklyReport(weekStart: string, report: unknown): Promise<void> {
  await getDb().runAsync(
    `INSERT INTO weekly_reports (week_start, json, created_at) VALUES (?, ?, ?)
     ON CONFLICT(week_start) DO UPDATE SET json = excluded.json, created_at = excluded.created_at`,
    [weekStart, JSON.stringify(report), Date.now()],
  );
}

export async function loadWeeklyReport<T>(weekStart: string): Promise<T | null> {
  const r = await getDb().getFirstAsync<{ json: string }>(
    'SELECT json FROM weekly_reports WHERE week_start = ?',
    [weekStart],
  );
  if (!r) return null;
  try {
    return JSON.parse(r.json) as T;
  } catch {
    return null;
  }
}

/** A stored JSON array that we would rather read as empty than crash on. */
function safeParseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}
