import { DAY_STEPS, FIRST_DEAL, STRETCHES, dealDay, type Deal, type DealLog, type DealRecord, type SavedDeal } from './deal';

/**
 * Test apps 13 to 19 had an agreement for each app: in turns first ("3 times a
 * day, 10 minutes at a time"), in minutes since 19. All of them together become
 * the one agreement. Only for a phone that had one of those; it can go when this
 * is the real app.
 */
type Turns = { times: number | null; minutes: number; from: number | null };
type Minutes = { day: number | null; stretch: number; from: number | null; early?: number | null; lock?: boolean };
export type OldDeals = { base: Turns | Minutes | null; deals: Record<string, { deal: Turns | Minutes; started: string; changedAt: number; next?: { deal: Turns | Minutes; day: string } }> };
type OldRecord = { used: number; extra?: boolean; times: number | null; minutes?: number; emergency?: boolean; did?: Record<string, number> };

const MIN_MS = 60_000;

// "Used up is used up" was in every sentence that counted turns, so nobody chose it there.
const inMinutes = (d: Turns | Minutes): Minutes => ('stretch' in d ? d : { day: d.times === null ? null : d.times * d.minutes, stretch: d.minutes, from: d.from });

/** Their minutes together, and the strictest of the rest. Null: there was nothing yet. */
export function oneDeal(old: OldDeals, chosen: string[], now: Date): SavedDeal | null {
  const mine = chosen.flatMap((p) => (old.deals[p] ? [{ pkg: p, ...old.deals[p] }] : []));
  if (mine.length === 0) return null;
  const today = dealDay(now);
  const each = mine.map((m) => ({ pkg: m.pkg, ...inMinutes(m.next && today >= m.next.day ? m.next.deal : m.deal) }));
  const open = each.filter((d) => d.day !== 0);
  const sum = open.reduce<number | null>((all, d) => (all === null || d.day === null ? null : all + d.day), 0);
  const evenings = each.flatMap((d) => (d.from === null ? [] : [d.from])).sort((a, b) => ((a + 12) % 24) - ((b + 12) % 24));
  const deal: Deal = {
    ...FIRST_DEAL,
    day: open.length === 0 ? FIRST_DEAL.day : sum === null ? null : ([...DAY_STEPS].reverse().find((s) => s <= sum) ?? DAY_STEPS[0]),
    stretch: STRETCHES.find((s) => s >= Math.min(...(open.length > 0 ? open : each).map((d) => d.stretch))) ?? FIRST_DEAL.stretch,
    from: evenings[0] ?? null,
    till: Math.max(FIRST_DEAL.till, ...each.map((d) => d.early ?? 0)),
    lock: each.every((d) => d.lock === true),
    // An app that stayed closed still does.
    own: Object.fromEntries(each.filter((d) => d.day === 0).map((d) => [d.pkg, 0])),
  };
  return { deal, started: mine.map((m) => m.started).sort()[0]!, changedAt: Math.max(...mine.map((m) => m.changedAt)) };
}

function record(kept: DealRecord | OldRecord): DealRecord {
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
    day: null,
    ...(kept.emergency ? { emergency: true } : {}),
    ...(kept.did ? { did: kept.did } : {}),
  };
}

/** The days that went by, with what all apps had agreed together on each. */
export function oneLog(old: Record<string, Record<string, DealRecord | OldRecord>>): DealLog {
  return Object.fromEntries(
    Object.entries(old).map(([day, apps]) => {
      const agreed = Object.values(apps).map((r) => ('spent' in r ? r.day : r.times === null ? null : r.times * (r.minutes ?? 10)));
      const sum = agreed.reduce<number | null>((all, n) => (all === null || n === null ? null : all + n), 0);
      return [day, Object.fromEntries(Object.entries(apps).map(([pkg, r]) => [pkg, { ...record(r), day: sum }]))];
    }),
  );
}
