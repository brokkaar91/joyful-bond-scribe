import { dateLocale, tr } from '@/i18n';

import { dayKey, lastDays, startOfWeek } from './day';
import { formatHour } from './format';

/**
 * The 7×4 heatmap on A2: which part of the day someone reaches for the phone.
 * Four bands keep it readable on a 390pt frame, and they match the design's
 * Morning / Midday / Evening / After 23:00 rows.
 */
export type TimeBand = 'morning' | 'midday' | 'evening' | 'late';

export function bandLabel(band: TimeBand): string {
  return {
    morning: tr('Morning'),
    midday: tr('Midday'),
    evening: tr('Evening'),
    late: tr('After {time}', { time: formatHour(23) }),
  }[band];
}

export const BANDS: TimeBand[] = ['morning', 'midday', 'evening', 'late'];

export function bandFor(date: Date): TimeBand {
  const h = date.getHours();
  if (h >= 23 || h < 6) return 'late';
  if (h < 12) return 'morning';
  if (h < 18) return 'midday';
  return 'evening';
}

export type HeatCell = { day: string; band: TimeBand; count: number };

/** Count pause moments per day and band, for the trigger map. */
export function buildHeatmap(
  events: { ts: number }[],
  days = 7,
  now = new Date(),
): { days: string[]; cells: HeatCell[]; max: number } {
  const window = lastDays(days, now);
  const keys = window.map((d) => d.key);
  const counts = new Map<string, number>();

  for (const e of events) {
    const d = new Date(e.ts);
    const key = dayKey(d);
    if (!keys.includes(key)) continue;
    const id = `${key}|${bandFor(d)}`;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  const cells: HeatCell[] = [];
  let max = 0;
  for (const key of keys) {
    for (const band of BANDS) {
      const count = counts.get(`${key}|${band}`) ?? 0;
      max = Math.max(max, count);
      cells.push({ day: key, band, count });
    }
  }
  return { days: keys, cells, max };
}

/** The band with the most reaches, for the one-line summary under the map. */
export function busiestBand(cells: HeatCell[]): { band: TimeBand; count: number } | null {
  const totals = new Map<TimeBand, number>();
  for (const cell of cells) totals.set(cell.band, (totals.get(cell.band) ?? 0) + cell.count);
  let best: { band: TimeBand; count: number } | null = null;
  for (const [band, count] of totals) {
    if (count > 0 && (!best || count > best.count)) best = { band, count };
  }
  return best;
}

/** `YYYY-MM-DD` of the Monday that starts the week containing `date`. */
export function weekKey(date: Date): string {
  return dayKey(startOfWeek(date));
}

/** "15 – 21 September", the way A2 titles the week. */
export function formatWeekRange(weekStart: Date): string {
  const end = new Date(
    weekStart.getFullYear(),
    weekStart.getMonth(),
    weekStart.getDate() + 6,
  );
  const sameMonth = weekStart.getMonth() === end.getMonth();
  const month = end.toLocaleDateString(dateLocale(), { month: 'long' });
  if (sameMonth) return `${weekStart.getDate()} – ${end.getDate()} ${month}`;
  const startMonth = weekStart.toLocaleDateString(dateLocale(), { month: 'short' });
  return `${weekStart.getDate()} ${startMonth} – ${end.getDate()} ${month}`;
}

/** Mon…Sun initials for the heatmap columns. */
export function dayInitials(dayKeys: string[]): string[] {
  return dayKeys.map((k) => {
    const [y, m, d] = k.split('-').map(Number);
    const date = new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1);
    return date.toLocaleDateString(dateLocale(), { weekday: 'short' }).slice(0, 2);
  });
}
