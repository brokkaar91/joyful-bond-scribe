import { openDb } from '@/db';
import type { DayUsage } from '@/lib/usage';

/**
 * The days that are over, kept on the phone (docs/DECISIONS.md, 2026-12-21).
 *
 * Android only keeps its usage log for about a week. Without these days "time
 * back since the start" stopped growing after that week, and last month was
 * empty. Only complete days go in, so what is stored never changes again.
 */

/** A little over a year; older days are cleaned up. */
const KEEP_DAYS = 400;

type Row = { day_key: string; total: number; per_package: string; opens: string };

/** The stored days from `first` up to and including `last` ("YYYY-MM-DD"). */
export async function storedDays(first: string, last: string): Promise<DayUsage[]> {
  const db = await openDb();
  const rows = await db.getAllAsync<Row>('SELECT * FROM day_usage WHERE day_key >= ? AND day_key <= ?', [first, last]);
  return rows.flatMap((r) => {
    try {
      return [{ key: r.day_key, total: r.total, perPackage: JSON.parse(r.per_package), opens: JSON.parse(r.opens) } as DayUsage];
    } catch {
      return [];
    }
  });
}

export async function storeDays(days: DayUsage[]): Promise<void> {
  if (days.length === 0) return;
  const db = await openDb();
  for (const d of days) {
    await db.runAsync('INSERT OR REPLACE INTO day_usage (day_key, total, per_package, opens) VALUES (?, ?, ?, ?)', [
      d.key,
      d.total,
      JSON.stringify(d.perPackage),
      JSON.stringify(d.opens ?? {}),
    ]);
  }
  await db.runAsync(
    'DELETE FROM day_usage WHERE day_key NOT IN (SELECT day_key FROM day_usage ORDER BY day_key DESC LIMIT ?)',
    [KEEP_DAYS],
  );
}
