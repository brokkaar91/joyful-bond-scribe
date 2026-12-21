import * as SQLite from 'expo-sqlite';

import { ALL_TABLES, MIGRATIONS, SCHEMA_VERSION } from './schema';

const DB_NAME = 'pauseloop8.db';

let db: SQLite.SQLiteDatabase | null = null;
let opening: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Open the database and bring it up to the current schema version. The app and
 * a widget on the home screen can ask at the same moment; both wait for the
 * same opening, or a migration would run twice at once.
 */
export function openDb(): Promise<SQLite.SQLiteDatabase> {
  if (db) return Promise.resolve(db);
  opening ??= open().finally(() => {
    opening = null;
  });
  return opening;
}

async function open(): Promise<SQLite.SQLiteDatabase> {
  const handle = await SQLite.openDatabaseAsync(DB_NAME);
  await handle.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(handle);
  db = handle;
  return handle;
}

async function migrate(handle: SQLite.SQLiteDatabase): Promise<void> {
  const row = await handle.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const from = row?.user_version ?? 0;
  if (from >= SCHEMA_VERSION) return;

  for (const migration of MIGRATIONS) {
    if (migration.version <= from) continue;
    await handle.withTransactionAsync(async () => {
      for (const statement of migration.statements) {
        await handle.execAsync(statement);
      }
      // Record each step as it lands, so a migration that is not idempotent
      // (ALTER TABLE ADD COLUMN) never runs twice after a crash halfway.
      // PRAGMA does not accept a bound parameter; the value is our own constant.
      await handle.execAsync(`PRAGMA user_version = ${migration.version}`);
    });
  }
}

export function getDb(): SQLite.SQLiteDatabase {
  if (!db) throw new Error('Database not open yet — call openDb() first');
  return db;
}

/**
 * "Delete all data" in Settings (A4). Drops every row we own, then restores the
 * empty schema, so the app is exactly as it was on first install.
 */
export async function deleteAllData(): Promise<void> {
  const handle = await openDb();
  await handle.withTransactionAsync(async () => {
    for (const table of ALL_TABLES) {
      await handle.execAsync(`DELETE FROM ${table}`);
    }
  });
}

/** Data export (A4, and a Play requirement). Plain JSON, nothing hashed. */
export async function exportAllData(): Promise<Record<string, unknown[]>> {
  const handle = await openDb();
  const out: Record<string, unknown[]> = {};
  for (const table of ALL_TABLES) {
    out[table] = await handle.getAllAsync(`SELECT * FROM ${table}`);
  }
  return out;
}

export * from './schema';
export * from './repositories';
