import { addDays, dayKey } from './day';
import { dealDay, dealOn, type DealLog, type DealRecord, type SavedDeal } from './deal';
import { EMERGENCY_OPEN_MIN } from './emergency';
import type { DayUsage } from './usage';

/**
 * The month in little shields (Geoff, 2026-12-27: "Een vol schildje voor elke
 * dag die lukte"). A full one is a day they kept to what they agreed, half is a
 * day with the emergency button or the one extra. There is no streak, so
 * nothing can break. Pure, so it is tested.
 */
export type DayMark = 'kept' | 'half' | 'empty';

/** An app with an agreement, as Insights knows it. */
export type AgreedApp = { pkg: string; saved: SavedDeal };

/**
 * How one app went on one day. "Empty" only when Android measured far more than
 * the sentence can come to: then the shield was off, and a full one would be a lie.
 */
export function dayMark(saved: SavedDeal, record: DealRecord | undefined, minutes: number, day: string): DayMark {
  const deal = dealOn(saved, day);
  const times = record ? record.times : deal.times;
  if (times !== null) {
    const room = (times + (record?.extra ? 1 : 0)) * (record?.minutes ?? deal.minutes) + (record?.emergency ? EMERGENCY_OPEN_MIN : 0);
    // Open late too: a day of Android can hold the night of two of ours, which start at 06:00.
    if (minutes > room * (deal.from === null ? 2 : 1) * 1.25 + 10) return 'empty';
  }
  return record?.extra || record?.emergency ? 'half' : 'kept';
}

const WORST: DayMark[] = ['empty', 'half', 'kept'];

/** All agreements of that day together, or null when there is nothing to say about it. */
export function markOfDay(apps: AgreedApp[], log: DealLog, usage: DayUsage | undefined, day: string): DayMark | null {
  // Not the day it was agreed on: that one had begun without it.
  const agreed = apps.filter((a) => a.saved.started < day);
  const measured = usage !== undefined && usage.total > 0;
  if (agreed.length === 0 || (!measured && !agreed.some((a) => log[day]?.[a.pkg]))) return null;
  const marks = agreed.map((a) => dayMark(a.saved, log[day]?.[a.pkg], usage?.perPackage[a.pkg] ?? 0, day));
  return WORST.find((m) => marks.includes(m)) ?? null;
}

export type MonthDay = { date: string; day: number; mark: DayMark | 'today' | 'ahead' | null };
export type Month = {
  first: Date;
  /** Empty places before the first day; a week starts on Monday. */
  lead: number;
  days: MonthDay[];
  kept: number;
  counted: number;
  /** What they chose instead most often this month, and how often. */
  did: { instead: string; times: number } | null;
};

/** `back`: 0 is this month, 1 the one before. */
export function monthOf({ apps, log, usage, now, back = 0 }: { apps: AgreedApp[]; log: DealLog; usage: DayUsage[]; now: Date; back?: number }): Month {
  const today = dealDay(now);
  const at = new Date(`${today}T12:00:00`);
  const first = new Date(at.getFullYear(), at.getMonth() - back, 1, 12);
  const byKey = new Map(usage.map((d) => [d.key, d]));
  const days: MonthDay[] = [];
  const did: Record<string, number> = {};
  for (let d = first; d.getMonth() === first.getMonth(); d = addDays(d, 1)) {
    const key = dayKey(d);
    days.push({ date: key, day: d.getDate(), mark: key === today ? 'today' : key > today ? 'ahead' : markOfDay(apps, log, byKey.get(key), key) });
    for (const { pkg } of apps) for (const [what, n] of Object.entries(log[key]?.[pkg]?.did ?? {})) did[what] = (did[what] ?? 0) + n;
  }
  const most = Object.entries(did).sort((a, b) => b[1] - a[1])[0];
  return {
    first,
    lead: (first.getDay() + 6) % 7,
    days,
    kept: days.filter((d) => d.mark === 'kept').length,
    counted: days.filter((d) => d.mark === 'kept' || d.mark === 'half' || d.mark === 'empty').length,
    did: most ? { instead: most[0], times: most[1] } : null,
  };
}
