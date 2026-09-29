import { ALL_TABLES, MIGRATIONS, SCHEMA_VERSION } from '../../db/schema';

describe('database schema', () => {
  it('brings every phone up to the last migration', () => {
    expect(SCHEMA_VERSION).toBe(MIGRATIONS[MIGRATIONS.length - 1]!.version);
  });

  it('numbers migrations 1, 2, 3 … without gaps', () => {
    expect(MIGRATIONS.map((m) => m.version)).toEqual(MIGRATIONS.map((_, i) => i + 1));
  });

  it('lists every table a migration creates, so "Delete all data" and the export reach it', () => {
    const created = MIGRATIONS.flatMap((m) => m.statements)
      .map((s) => /CREATE TABLE IF NOT EXISTS (\w+)/.exec(s)?.[1])
      .filter((t): t is string => !!t);
    expect([...ALL_TABLES].sort()).toEqual([...new Set(created)].sort());
  });
});
