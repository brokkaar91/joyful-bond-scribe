import type { DayUsage } from './usage';

/** What Apple shares in the EU: how long an app was in front during one hour. Not when, and not how often. */
export type HourOfUse = { id: string; start: number; ms: number };

const OWN = 'com.getscreenlimit.app';

/**
 * Minutes per day from hours of use. `opens` stays out: an iPhone does not
 * count them, and we show nothing rather than guess.
 */
export function usageByDay(hours: readonly HourOfUse[], days: readonly { key: string; start: Date; end: Date }[]): DayUsage[] {
  return days.map(({ key, start, end }) => {
    const ms: Record<string, number> = {};
    let total = 0;
    for (const h of hours) {
      if (h.start < start.getTime() || h.start >= end.getTime() || h.id === OWN) continue;
      ms[h.id] = (ms[h.id] ?? 0) + h.ms;
      total += h.ms;
    }
    const perPackage = Object.fromEntries(Object.entries(ms).map(([id, v]) => [id, Math.round(v / 60_000)]));
    return { key, perPackage, total: Math.round(total / 60_000) };
  });
}
