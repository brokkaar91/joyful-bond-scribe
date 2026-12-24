import type { DayUsage } from './usage';

/** What Apple shares in the EU: how long an app was in front during one hour. Not when, and not how often. */
export type HourOfUse = { id: string; start: number; ms: number };

const OWN = 'com.getscreenlimit.app';
const HOUR_MS = 3_600_000;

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
      // "Yesterday by now" ends halfway an hour: then that hour counts for its share.
      const part = h.ms * Math.min(1, (end.getTime() - h.start) / HOUR_MS);
      ms[h.id] = (ms[h.id] ?? 0) + part;
      total += part;
    }
    const perPackage = Object.fromEntries(Object.entries(ms).map(([id, v]) => [id, Math.round(v / 60_000)]));
    return { key, perPackage, total: Math.round(total / 60_000) };
  });
}

const EU = 'AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK'.split(' ');

/**
 * Apple shares minutes with apps only for people in the EU. The phone's region
 * is a guess at that, so it only chooses what we promise beforehand; what the
 * phone really shares is in its answer.
 */
export function mayShareMinutes(region: string | null): boolean {
  return region === null || EU.includes(region.toUpperCase());
}
