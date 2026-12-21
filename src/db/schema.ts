/**
 * The local database (SPEC.md "Local data"). Everything the app knows lives
 * here, on the device, and never leaves it (CLAUDE.md rule 1).
 *
 * Migrations are append-only: add a new entry to MIGRATIONS, never edit an old
 * one, because a shipped migration has already run on someone's phone.
 */
export const MIGRATIONS: { version: number; statements: string[] }[] = [
  {
    version: 1,
    statements: [
      `CREATE TABLE IF NOT EXISTS apps (
         package TEXT PRIMARY KEY NOT NULL,
         label TEXT NOT NULL,
         category TEXT NOT NULL CHECK (category IN ('scroll','ai','other')),
         selected INTEGER NOT NULL DEFAULT 0
       )`,

      // One row per foreground stretch. `end` is null while the app is open.
      `CREATE TABLE IF NOT EXISTS usage_events (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         package TEXT NOT NULL,
         start INTEGER NOT NULL,
         end INTEGER,
         day_key TEXT NOT NULL
       )`,
      `CREATE INDEX IF NOT EXISTS idx_usage_day ON usage_events (day_key, package)`,
      `CREATE INDEX IF NOT EXISTS idx_usage_start ON usage_events (start)`,

      // One row per pause shown, with what the user did about it. This is the
      // lab's evidence and the weekly report's raw material.
      `CREATE TABLE IF NOT EXISTS pauses (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         package TEXT NOT NULL,
         ts INTEGER NOT NULL,
         day_key TEXT NOT NULL,
         arm TEXT,
         firmness TEXT NOT NULL,
         loops INTEGER NOT NULL,
         outcome TEXT CHECK (outcome IN ('let-go','opened','alternative','intention','blocked')),
         need TEXT,
         alternative TEXT,
         intention_min INTEGER,
         open_duration_ms INTEGER
       )`,
      `CREATE INDEX IF NOT EXISTS idx_pauses_day ON pauses (day_key)`,

      `CREATE TABLE IF NOT EXISTS budgets (
         day_key TEXT PRIMARY KEY NOT NULL,
         budget_min INTEGER NOT NULL
       )`,

      `CREATE TABLE IF NOT EXISTS goals (
         goal TEXT PRIMARY KEY NOT NULL,
         mini_versions TEXT NOT NULL,
         chosen_mini TEXT
       )`,

      `CREATE TABLE IF NOT EXISTS facts_seen (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         fact_id TEXT NOT NULL,
         seen_at INTEGER NOT NULL
       )`,
      `CREATE INDEX IF NOT EXISTS idx_facts_seen ON facts_seen (fact_id, seen_at)`,

      `CREATE TABLE IF NOT EXISTS deep_pause_sessions (
         id TEXT PRIMARY KEY NOT NULL,
         label TEXT NOT NULL,
         started_at INTEGER NOT NULL,
         ends_at INTEGER NOT NULL,
         packages TEXT NOT NULL,
         unbreakable INTEGER NOT NULL DEFAULT 0,
         schedule_id TEXT
       )`,

      `CREATE TABLE IF NOT EXISTS deep_pause_schedules (
         id TEXT PRIMARY KEY NOT NULL,
         label TEXT NOT NULL,
         days TEXT NOT NULL,
         from_hour INTEGER NOT NULL,
         to_hour INTEGER NOT NULL,
         packages TEXT NOT NULL,
         unbreakable INTEGER NOT NULL DEFAULT 0,
         enabled INTEGER NOT NULL DEFAULT 1
       )`,

      // effective_from is what makes loosening a rule wait until tomorrow.
      `CREATE TABLE IF NOT EXISTS hard_block_rules (
         id TEXT PRIMARY KEY NOT NULL,
         trigger_type TEXT NOT NULL,
         packages TEXT NOT NULL,
         firmness TEXT NOT NULL,
         enabled INTEGER NOT NULL DEFAULT 0,
         effective_from INTEGER NOT NULL,
         from_hour INTEGER,
         to_hour INTEGER
       )`,

      `CREATE TABLE IF NOT EXISTS lab_arms (
         id TEXT PRIMARY KEY NOT NULL,
         alpha REAL NOT NULL DEFAULT 1,
         beta REAL NOT NULL DEFAULT 1
       )`,

      `CREATE TABLE IF NOT EXISTS settings (
         key TEXT PRIMARY KEY NOT NULL,
         value TEXT NOT NULL
       )`,

      `CREATE TABLE IF NOT EXISTS weekly_reports (
         week_start TEXT PRIMARY KEY NOT NULL,
         json TEXT NOT NULL,
         created_at INTEGER NOT NULL
       )`,

      // First names the user picked for nudges. First names only, on device.
      `CREATE TABLE IF NOT EXISTS circle_names (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         first_name TEXT NOT NULL
       )`,

      `CREATE TABLE IF NOT EXISTS nudges_sent (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         day_key TEXT NOT NULL,
         sent_at INTEGER NOT NULL,
         trigger_type TEXT NOT NULL
       )`,
      `CREATE INDEX IF NOT EXISTS idx_nudges_day ON nudges_sent (day_key)`,

      `CREATE TABLE IF NOT EXISTS emergency_unlocks (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         day_key TEXT NOT NULL,
         used_at INTEGER NOT NULL
       )`,
    ],
  },
  {
    // Doomscroll limit: each long, unbroken stretch in a chosen app that
    // reached the limit, how it ended, and how the user said it felt.
    version: 2,
    statements: [
      `CREATE TABLE IF NOT EXISTS doomscroll_sessions (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         day_key TEXT NOT NULL,
         package TEXT NOT NULL,
         started_at INTEGER NOT NULL,
         ended_at INTEGER,
         pauses INTEGER NOT NULL DEFAULT 0,
         outcome TEXT,
         mood TEXT,
         meters REAL
       )`,
      `CREATE INDEX IF NOT EXISTS idx_doomscroll_day ON doomscroll_sessions (day_key)`,
    ],
  },
  {
    // A loosened strict rule: the stricter versions (JSON) that keep holding
    // until effective_from, the next midnight.
    version: 3,
    statements: [`ALTER TABLE hard_block_rules ADD COLUMN previous TEXT`],
  },
  {
    // Version 4 held a table for a feature that was removed (2026-12-21);
    // version 5 drops it on phones that still have it.
    version: 4,
    statements: [],
  },
  {
    version: 5,
    statements: [`DROP INDEX IF EXISTS idx_feed_skips_day`, `DROP TABLE IF EXISTS feed_skips`],
  },
  {
    // Android throws its usage log away after about a week. A day that is over
    // is kept here, so "time back since the start" keeps counting after that.
    // The weekly averages are worked out from these days now, so the old stored
    // ones (overlapping weeks, or zeros once the log was gone) go.
    version: 6,
    statements: [
      `CREATE TABLE IF NOT EXISTS day_usage (
         day_key TEXT PRIMARY KEY NOT NULL,
         total INTEGER NOT NULL,
         per_package TEXT NOT NULL,
         opens TEXT NOT NULL
       )`,
      `DELETE FROM settings WHERE key = 'weekAverages'`,
    ],
  },
];

/**
 * The version the database is brought up to: always the last migration, so a
 * new migration can never be skipped by forgetting to raise a number.
 */
export const SCHEMA_VERSION = Math.max(...MIGRATIONS.map((m) => m.version));

/** Every table we own, so "Delete all data" cannot miss one (A4). */
export const ALL_TABLES = [
  'apps',
  'usage_events',
  'pauses',
  'budgets',
  'goals',
  'facts_seen',
  'deep_pause_sessions',
  'deep_pause_schedules',
  'hard_block_rules',
  'lab_arms',
  'settings',
  'weekly_reports',
  'circle_names',
  'nudges_sent',
  'emergency_unlocks',
  'doomscroll_sessions',
  'day_usage',
] as const;
