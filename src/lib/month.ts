import { addDays, dayKey } from './day';
import { dealDay, dealOn, usedOn, type Covered, type DealLog, type SavedDeal } from './deal';
import { EMERGENCY_OPEN_MIN } from './emergency';
import type { DayUsage } from './usage';

/**
 * How a day went, and the month in little shields (Geoff, 2026-12-27: "Een vol
 * schildje voor elke dag die lukte"). A full one is a day they kept to what they
 * agreed, half is a day with the emergency button or extra minutes. The game
 * (./game) counts with the same marks. Pure, so it is tested.
 */
export type DayMark = 'kept' | 'half' | 'empty';

/** The agreement, and the apps it is for. */
export type Pact = { saved: SavedDeal; apps: Covered };

/**
 * All apps together on one day, or null when there is nothing to say about it.
 * "Empty" only when Android measured far more than the sentence can come to:
 * then the shield was off, and a full one would be a lie.
 */
export function markOfDay({ saved, apps }: Pact, log: DealLog, usage: DayUsage | undefined, day: string): DayMark | null {
  if (day < saved.started) return null;
  // The day an app came in had begun without it: only what Turtle Mode counted itself says something then.
  const whole = Object.keys(apps).filter((p) => apps[p]! < day);
  const records = Object.keys(apps).flatMap((p) => log[day]?.[p] ?? []);
  const measured = usage !== undefined && usage.total > 0;
  if (records.length === 0 && !(measured && whole.length > 0)) return null;
  const agreed = usedOn(log, saved, apps, day)!.agreed;
  if (agreed !== null && measured) {
    const extra = records.reduce((sum, r) => sum + Math.max(r.extra, r.extraOwn ?? 0), 0) / 60_000;
    const room = agreed + extra + (records.some((r) => r.emergency) ? EMERGENCY_OPEN_MIN : 0);
    const minutes = whole.reduce((sum, p) => sum + (usage.perPackage[p] ?? 0), 0);
    // Open late too: a day of Android can hold the night of two of ours, which start at 06:00.
    if (minutes > room * (dealOn(saved, day).from === null ? 2 : 1) * 1.25 + 10) return 'empty';
  }
  return records.some((r) => r.extras > 0 || r.emergency) ? 'half' : 'kept';
}

export type MonthDay = { date: string; day: number; mark: DayMark | 'today' | 'ahead' | null };
export type Month = {
  first: Date;
  /** Empty places before the first day; a week starts on Monday. */
  lead: number;
  days: MonthDay[];
  kept: number;
  counted: number;
  /** What they chose instead this month, most often first. */
  did: { id: string; times: number }[];
};

/** `back`: 0 is this month, 1 the one before. `settled`: what the game wrote down when a day was over; that no longer changes. */
export function monthOf({ pact, log, usage, settled = {}, now, back = 0 }: { pact: Pact | null; log: DealLog; usage: DayUsage[]; settled?: Record<string, DayMark | null>; now: Date; back?: number }): Month {
  const today = dealDay(now);
  const at = new Date(`${today}T12:00:00`);
  const first = new Date(at.getFullYear(), at.getMonth() - back, 1, 12);
  const byKey = new Map(usage.map((d) => [d.key, d]));
  const days: MonthDay[] = [];
  const did: Record<string, number> = {};
  for (let d = first; d.getMonth() === first.getMonth(); d = addDays(d, 1)) {
    const key = dayKey(d);
    const mark = key === today ? 'today' : key > today ? 'ahead' : key in settled ? settled[key]! : pact ? markOfDay(pact, log, byKey.get(key), key) : null;
    days.push({ date: key, day: d.getDate(), mark });
    for (const record of Object.values(log[key] ?? {})) for (const [what, n] of Object.entries(record.did ?? {})) did[what] = (did[what] ?? 0) + n;
  }
  return {
    first,
    lead: (first.getDay() + 6) % 7,
    days,
    kept: days.filter((d) => d.mark === 'kept').length,
    counted: days.filter((d) => d.mark === 'kept' || d.mark === 'half' || d.mark === 'empty').length,
    did: Object.entries(did).map(([id, times]) => ({ id, times })).sort((a, b) => b.times - a.times),
  };
}
