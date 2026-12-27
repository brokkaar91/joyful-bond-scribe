import type { Deal, DealLog, DealRecord, SavedDeal } from './deal';

/**
 * Test apps 13 to 18 counted turns: "3 times a day, 10 minutes at a time". That
 * becomes 30 minutes a day, at most 10 in one go. Only for a phone that had one
 * of those; it can go when this is the real app.
 */
type OldDeal = { times: number | null; minutes: number; from: number | null };
type OldRecord = { used: number; extra?: boolean; times: number | null; minutes?: number; emergency?: boolean; did?: Record<string, number> };
type Kept<T, Old> = T | Old;

const MIN_MS = 60_000;

function deal(kept: Kept<Deal, OldDeal>): Deal {
  if ('stretch' in kept) return kept;
  const { times, minutes, from } = kept;
  // "Used up is used up" was in every sentence, so nobody chose it. Now it is a rule to add.
  return { day: times === null ? null : times * minutes, stretch: minutes, from, early: null, times: null, longer: false, lock: false };
}

function record(kept: Kept<DealRecord, OldRecord>): DealRecord {
  if ('spent' in kept) return kept;
  const minutes = kept.minutes ?? 10;
  return {
    // What a turn came to at the most: how long they were really in it was not kept.
    spent: Math.max(0, kept.used) * minutes * MIN_MS,
    run: 0,
    left: 0,
    opens: Math.max(0, kept.used),
    passed: Math.max(0, kept.used),
    extras: kept.extra ? 1 : 0,
    extra: kept.extra ? minutes * MIN_MS : 0,
    day: kept.times === null ? null : kept.times * minutes,
    ...(kept.emergency ? { emergency: true } : {}),
    ...(kept.did ? { did: kept.did } : {}),
  };
}

export const baseInMinutes = (kept: Kept<Deal, OldDeal> | null): Deal | null => (kept ? deal(kept) : null);

export function dealsInMinutes(kept: Record<string, SavedDeal>): Record<string, SavedDeal> {
  return Object.fromEntries(Object.entries(kept).map(([pkg, s]) => [pkg, { ...s, deal: deal(s.deal), ...(s.next ? { next: { ...s.next, deal: deal(s.next.deal) } } : {}) }]));
}

export function logInMinutes(kept: DealLog): DealLog {
  return Object.fromEntries(Object.entries(kept).map(([day, apps]) => [day, Object.fromEntries(Object.entries(apps).map(([pkg, r]) => [pkg, record(r)]))]));
}
