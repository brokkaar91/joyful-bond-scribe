import { strictBudget } from '@/lib/budget';
import { addDays, dayKey, startOfDay } from '@/lib/day';
import { initialArms, LAB_ARM_IDS, type LabArm, type LabArmId } from '@/lib/lab';
import type { DeepPauseSchedule, DeepPauseSession } from '@/lib/deepPause';
import type { HardBlockFirmness, HardBlockRule, HardBlockRuleVersion, HardBlockTrigger } from '@/lib/hardBlock';
import type { AppCategory } from '@/lib/pauseDecision';
import type { Firmness } from '@/lib/firmness';

import { withThinkFirst } from '@/data/apps';
import { getDb } from './index';
import type { DoomscrollSession, Mood } from '@/lib/doomscroll';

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

/**
 * Every read of an app goes through withThinkFirst: an app saved as an AI app
 * while Think first shipped is paused like any other app while it does not.
 */
export async function listApps(): Promise<AppRow[]> {
  const rows = await getDb().getAllAsync<{
    package: string;
    label: string;
    category: AppCategory;
    selected: number;
  }>('SELECT * FROM apps ORDER BY label');
  return rows.map((r) => ({ ...r, category: withThinkFirst(r.category), selected: r.selected === 1 }));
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
  return r ? { ...r, category: withThinkFirst(r.category), selected: r.selected === 1 } : null;
}

/* ---------------------------------------------------------- usage events */

// Screen time is no longer stored here. Android's usage log is the source of
// truth and is read through src/services/usage.ts. The `usage_events` table
// stays in the schema only because migrations are append-only; nothing writes
// to it or reads from it any more.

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
/**
 * Pauses of this app today that the user answered. One left without a choice
 * (home button, another app) is not an open: counting it made the next pause
 * jump two steps at once, 8 s straight to 24 s (Geoff, 2026-09-28).
 */
export async function openCountToday(packageName: string, now = new Date()): Promise<number> {
  const r = await getDb().getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM pauses WHERE package = ? AND day_key = ? AND outcome IS NOT NULL',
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

/**
 * Today's answered pauses per app, and how many of them the user let go, for
 * the dots on Today; plus how often the user thought first before an AI app.
 */
export async function pausesByPackageToday(
  now = new Date(),
): Promise<{ perPackage: Record<string, { pauses: number; letGo: number }>; thoughtFirst: number }> {
  const rows = await getDb().getAllAsync<{ package: string; pauses: number; letGo: number; thought: number }>(
    `SELECT package,
            COUNT(*) AS pauses,
            SUM(CASE WHEN outcome IN ('let-go', 'alternative') THEN 1 ELSE 0 END) AS letGo,
            SUM(CASE WHEN alternative = 'thought-first' THEN 1 ELSE 0 END) AS thought
       FROM pauses WHERE day_key = ? AND outcome IS NOT NULL GROUP BY package`,
    [dayKey(now)],
  );
  const perPackage: Record<string, { pauses: number; letGo: number }> = {};
  let thoughtFirst = 0;
  for (const r of rows) {
    perPackage[r.package] = { pauses: r.pauses, letGo: r.letGo ?? 0 };
    thoughtFirst += r.thought ?? 0;
  }
  return { perPackage, thoughtFirst };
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

/**
 * The budget a strict rule ("an hour over my limit") judges today by: the
 * lower of the one today started with and today's. Raising the limit then
 * only loosens the rule from tomorrow, like any other loosening (SPEC.md §7);
 * lowering it tightens at once. No budget (0) never counts as the lower one.
 */
export async function getStrictBudget(date = new Date()): Promise<number> {
  const [today, before] = await Promise.all([
    getBudget(date),
    getDb().getFirstAsync<{ budget_min: number }>(
      'SELECT budget_min FROM budgets WHERE day_key < ? ORDER BY day_key DESC LIMIT 1',
      [dayKey(date)],
    ),
  ]);
  return strictBudget(before?.budget_min ?? 0, today);
}

/* ------------------------------------------------------------ facts seen */

export async function markFactSeen(factId: string, at = new Date()): Promise<void> {
  await getDb().runAsync('INSERT INTO facts_seen (fact_id, seen_at) VALUES (?, ?)', [
    factId,
    at.getTime(),
  ]);
}

export async function listFactsSeen(sinceDays = 14): Promise<{ id: string; seenAt: number }[]> {
  const since = startOfDay(addDays(new Date(), -sinceDays)).getTime();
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
    previous: string | null;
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
    previous: parseRuleVersions(r.previous),
  }));
}

export async function saveHardBlockRule(rule: HardBlockRule): Promise<void> {
  await getDb().runAsync(
    `INSERT INTO hard_block_rules (id, trigger_type, packages, firmness, enabled, effective_from, from_hour, to_hour, previous)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET trigger_type = excluded.trigger_type,
       packages = excluded.packages, firmness = excluded.firmness,
       enabled = excluded.enabled, effective_from = excluded.effective_from,
       from_hour = excluded.from_hour, to_hour = excluded.to_hour,
       previous = excluded.previous`,
    [
      rule.id,
      rule.trigger,
      JSON.stringify(rule.packages),
      rule.firmness,
      rule.enabled ? 1 : 0,
      rule.effectiveFrom,
      rule.fromHour ?? null,
      rule.toHour ?? null,
      JSON.stringify(rule.previous ?? []),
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

export async function nudgeSentToday(trigger: string, now = new Date()): Promise<boolean> {
  const r = await getDb().getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM nudges_sent WHERE day_key = ? AND trigger_type = ?',
    [dayKey(now), trigger],
  );
  return (r?.n ?? 0) > 0;
}

/* ----------------------------------------------------------- feed skips */

/** The Feed filter kept a feed away (FF2). Returns the row, to undo it. */
export async function recordFeedSkip(packageName: string, view: string, now = new Date()): Promise<number> {
  const r = await getDb().runAsync('INSERT INTO feed_skips (day_key, at, package, view) VALUES (?, ?, ?, ?)', [
    dayKey(now),
    now.getTime(),
    packageName,
    view,
  ]);
  return Number(r.lastInsertRowId);
}

/** "Show it for 10 minutes": that one was not a skip after all. */
export async function undoFeedSkip(id: number): Promise<void> {
  await getDb().runAsync('DELETE FROM feed_skips WHERE id = ?', [id]);
}

/** Skips per day for one app, over the 7 days up to and including `now`. */
export async function feedSkipsLastWeek(packageName: string, now = new Date()): Promise<Record<string, number>> {
  const from = dayKey(addDays(startOfDay(now), -6));
  const rows = await getDb().getAllAsync<{ day_key: string; n: number }>(
    'SELECT day_key, COUNT(*) AS n FROM feed_skips WHERE package = ? AND day_key >= ? GROUP BY day_key',
    [packageName, from],
  );
  return Object.fromEntries(rows.map((r) => [r.day_key, r.n]));
}

/* ------------------------------------------------------------ doomscroll */

export type DoomscrollRow = DoomscrollSession & { id: number; package: string; dayKey: string };

export async function insertDoomscroll(p: { package: string; startedAt: number }): Promise<number> {
  const r = await getDb().runAsync(
    'INSERT INTO doomscroll_sessions (day_key, package, started_at) VALUES (?, ?, ?)',
    [dayKey(new Date(p.startedAt)), p.package, p.startedAt],
  );
  return r.lastInsertRowId;
}

export async function updateDoomscroll(
  id: number,
  patch: Partial<Pick<DoomscrollSession, 'endedAt' | 'pauses' | 'outcome' | 'mood' | 'meters'>>,
): Promise<void> {
  const columns: Record<string, string> = {
    endedAt: 'ended_at',
    pauses: 'pauses',
    outcome: 'outcome',
    mood: 'mood',
    meters: 'meters',
  };
  const sets: string[] = [];
  const values: (string | number | null)[] = [];
  for (const [key, column] of Object.entries(columns)) {
    if (!(key in patch)) continue;
    sets.push(`${column} = ?`);
    values.push((patch as Record<string, string | number | null>)[key] ?? null);
  }
  if (sets.length === 0) return;
  await getDb().runAsync(`UPDATE doomscroll_sessions SET ${sets.join(', ')} WHERE id = ?`, [...values, id]);
}

/** Stretches that started at or after `since`, oldest first. */
export async function listDoomscroll(since: number): Promise<DoomscrollRow[]> {
  const rows = await getDb().getAllAsync<{
    id: number;
    day_key: string;
    package: string;
    started_at: number;
    ended_at: number | null;
    pauses: number;
    outcome: string | null;
    mood: string | null;
    meters: number | null;
  }>('SELECT * FROM doomscroll_sessions WHERE started_at >= ? ORDER BY started_at', [since]);
  return rows.map((r) => ({
    id: r.id,
    dayKey: r.day_key,
    package: r.package,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    pauses: r.pauses,
    outcome: (r.outcome as DoomscrollSession['outcome']) ?? null,
    mood: (r.mood as Mood | null) ?? null,
    meters: r.meters,
  }));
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
/** The loosened versions of a strict rule; anything unreadable counts as none. */
function parseRuleVersions(raw: string | null): HardBlockRuleVersion[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (v): v is HardBlockRuleVersion =>
        typeof v === 'object' && v !== null && Array.isArray((v as HardBlockRuleVersion).packages),
    );
  } catch {
    return [];
  }
}

function safeParseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

/* ----------------------------------------------------------- deep pause */

export async function listDeepPauseSchedules(): Promise<DeepPauseSchedule[]> {
  const rows = await getDb().getAllAsync<{
    id: string;
    label: string;
    days: string;
    from_hour: number;
    to_hour: number;
    packages: string;
    unbreakable: number;
    enabled: number;
  }>('SELECT * FROM deep_pause_schedules ORDER BY rowid');
  return rows.map((r) => ({
    id: r.id,
    label: r.label,
    days: JSON.parse(r.days) as number[],
    fromHour: r.from_hour,
    toHour: r.to_hour,
    packages: JSON.parse(r.packages) as string[],
    unbreakable: r.unbreakable === 1,
    enabled: r.enabled === 1,
  }));
}

/** The session that is running now or still to end, if any. */
export async function currentDeepPauseSession(now = new Date()): Promise<DeepPauseSession | null> {
  const row = await getDb().getFirstAsync<{
    id: string;
    label: string;
    started_at: number;
    ends_at: number;
    packages: string;
    unbreakable: number;
  }>('SELECT * FROM deep_pause_sessions WHERE ends_at > ? ORDER BY ends_at DESC LIMIT 1', [
    now.getTime(),
  ]);
  return row
    ? {
        id: row.id,
        label: row.label,
        startedAt: row.started_at,
        endsAt: row.ends_at,
        packages: JSON.parse(row.packages) as string[],
        unbreakable: row.unbreakable === 1,
      }
    : null;
}

/** Every session running now; they can overlap (a strict block during a Focus). */
export async function activeDeepPauseSessions(now = new Date()): Promise<DeepPauseSession[]> {
  const rows = await getDb().getAllAsync<{
    id: string;
    label: string;
    started_at: number;
    ends_at: number;
    packages: string;
    unbreakable: number;
  }>('SELECT * FROM deep_pause_sessions WHERE started_at <= ? AND ends_at > ? ORDER BY ends_at ASC', [
    now.getTime(),
    now.getTime(),
  ]);
  return rows.map((row) => ({
    id: row.id,
    label: row.label,
    startedAt: row.started_at,
    endsAt: row.ends_at,
    packages: JSON.parse(row.packages) as string[],
    unbreakable: row.unbreakable === 1,
  }));
}

export async function insertDeepPauseSession(session: DeepPauseSession): Promise<void> {
  await getDb().runAsync(
    `INSERT INTO deep_pause_sessions (id, label, started_at, ends_at, packages, unbreakable)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      session.id,
      session.label,
      session.startedAt,
      session.endsAt,
      JSON.stringify(session.packages),
      session.unbreakable ? 1 : 0,
    ],
  );
}

export async function deleteDeepPauseSession(id: string): Promise<void> {
  await getDb().runAsync('DELETE FROM deep_pause_sessions WHERE id = ?', [id]);
}

export async function saveDeepPauseSchedule(schedule: DeepPauseSchedule): Promise<void> {
  await getDb().runAsync(
    // An upsert, not REPLACE: the row keeps its place, and the free version
    // keeps the block that was made first (src/lib/premium.ts).
    `INSERT INTO deep_pause_schedules
       (id, label, days, from_hour, to_hour, packages, unbreakable, enabled)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET label = excluded.label, days = excluded.days,
       from_hour = excluded.from_hour, to_hour = excluded.to_hour, packages = excluded.packages,
       unbreakable = excluded.unbreakable, enabled = excluded.enabled`,
    [
      schedule.id,
      schedule.label,
      JSON.stringify(schedule.days),
      schedule.fromHour,
      schedule.toHour,
      JSON.stringify(schedule.packages),
      schedule.unbreakable ? 1 : 0,
      schedule.enabled ? 1 : 0,
    ],
  );
}

export async function setDeepPauseScheduleEnabled(id: string, enabled: boolean): Promise<void> {
  await getDb().runAsync('UPDATE deep_pause_schedules SET enabled = ? WHERE id = ?', [enabled ? 1 : 0, id]);
}

export async function deleteDeepPauseSchedule(id: string): Promise<void> {
  await getDb().runAsync('DELETE FROM deep_pause_schedules WHERE id = ?', [id]);
}

/**
 * The pauses since `since` where the app was opened anyway (straight away or
 * for a chosen number of minutes): the pact counts these in its evening window.
 */
export async function openedPausesSince(since: number): Promise<{ package: string; ts: number }[]> {
  return getDb().getAllAsync<{ package: string; ts: number }>(
    `SELECT package, ts FROM pauses WHERE ts >= ? AND outcome IN ('opened', 'intention') ORDER BY ts`,
    [since],
  );
}
