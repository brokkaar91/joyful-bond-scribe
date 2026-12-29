import { addDays, dayKey } from './day';
import { DAY_STEPS, dealDay, dealOn, stepDay, usedOn, type Deal, type DealLog } from './deal';
import { markOfDay, type Pact } from './month';
import type { DayUsage } from './usage';

/**
 * One question every Sunday (Geoff, 2026-12-27): does the agreement still fit?
 * It looks at the seven days before, and asks one thing. Easy: a little less. A
 * struggle all week: a little more, because an agreement you keep does more than
 * one you break, or "used up is used up" for who took extra minutes. A "no" is
 * respected for weeks. Pure, so it is tested.
 */
export type WeekQuestion = { deal: Deal } & (
  | { kind: 'less'; /** This many minutes were enough on all but one day. */ enough: number; day: number }
  | { kind: 'more'; /** Days with the emergency button, extra minutes, or no shield at all. */ hard: number; day: number; /** "Used up is used up" may help more: it was the extra minutes. */ lock: boolean }
  | { kind: 'fits' }
);

export type Answers = {
  /** The Sunday that was answered last. */
  answered: string | null;
  /** When they said no to less, and to more. */
  no: Record<string, string>;
};
export const NO_ANSWERS: Answers = { answered: null, no: {} };

const DAYS = 7;
/** With fewer days than this there is nothing to say yet. */
const ENOUGH_DAYS = 5;
const HARD_DAYS = 3;
/** The same thing is not proposed again within this many days. */
const NO_DAYS = 28;

const noon = (key: string) => new Date(`${key}T12:00:00`);
const daysAgo = (key: string, n: number) => dayKey(addDays(noon(key), -n));

/** A little room above what was enough. */
const less = (enough: number): number => DAY_STEPS.find((s) => s >= Math.max(10, enough + 5)) ?? Infinity;

/** The Sunday this question belongs to: today, or yesterday for who was away on Sunday. Null on other days. */
export function questionDay(now: Date): string | null {
  const today = dealDay(now);
  const weekday = noon(today).getDay();
  return weekday === 0 ? today : weekday === 1 ? daysAgo(today, 1) : null;
}

export function weekQuestion({ pact, log, usage, answers, now, sunday = questionDay(now) }: {
  pact: Pact | null;
  log: DealLog;
  usage: DayUsage[];
  answers: Answers;
  now: Date;
  sunday?: string | null;
}): WeekQuestion | null {
  if (!pact || sunday === null || answers.answered === sunday) return null;
  const { saved, apps } = pact;
  const deal = dealOn(saved, dealDay(now));
  // Nothing to count, or changed so lately that the week says nothing about it.
  if (deal.day === null || saved.next || dayKey(new Date(saved.changedAt)) > daysAgo(sunday, ENOUGH_DAYS)) return null;
  const byKey = new Map(usage.map((d) => [d.key, d]));
  const records = (day: string) => Object.keys(apps).flatMap((p) => log[day]?.[p] ?? []);
  const days = Array.from({ length: DAYS }, (_, i) => daysAgo(sunday, DAYS - i)).filter((d) => d > saved.started && (records(d).length > 0 || (byKey.get(d)?.total ?? 0) > 0));
  if (days.length < ENOUGH_DAYS) return null;
  const used = days.map((d) => usedOn(log, saved, apps, d)!.used).sort((a, b) => a - b);
  const hard = days.filter((d) => markOfDay(pact, log, byKey.get(d), d) !== 'kept').length;
  const refused = (kind: string) => (answers.no[kind] ?? '') > daysAgo(sunday, NO_DAYS);
  if (hard >= HARD_DAYS) {
    // Said no to one more, or there is no more: then a hard week needs no "it fits" either.
    const day = stepDay(deal.day, true);
    const lock = !deal.lock && days.filter((d) => records(d).some((r) => r.extras > 0)).length >= HARD_DAYS;
    return day === null || refused('more') ? null : { kind: 'more', deal, hard, day, lock };
  }
  // To five minutes: "22 was enough" is nothing to agree on.
  const enough = Math.ceil(used[used.length - 2]! / 5) * 5;
  if (hard === 0 && less(enough) < deal.day && !refused('less')) return { kind: 'less', deal, enough, day: less(enough) };
  return { kind: 'fits', deal };
}

/** What is kept after an answer, so it is not asked again. */
export function answered(answers: Answers, question: WeekQuestion, sunday: string, yes: boolean): Answers {
  return { answered: sunday, no: yes || question.kind === 'fits' ? answers.no : { ...answers.no, [question.kind]: sunday } };
}
