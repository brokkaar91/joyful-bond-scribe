import { addDays, dayKey } from './day';
import { DAY_STEPS, dealDay, dealOn, stepDay, type Deal, type DealLog } from './deal';
import { dayMark, type AgreedApp } from './month';
import type { DayUsage } from './usage';

/**
 * One question every Sunday (Geoff, 2026-12-27): does the agreement still fit?
 * It looks at the seven days before, picks one app, and asks one thing. Easy:
 * a little less. A struggle all week: a little more, because an agreement you
 * keep does more than one you break, or "used up is used up" for who took extra
 * minutes. Never more than one question, and a "no" is respected for weeks.
 * Pure, so it is tested.
 */
export type WeekQuestion = { pkg: string; deal: Deal } & (
  | { kind: 'less'; /** This many minutes were enough on all but one day. */ enough: number; day: number }
  | { kind: 'more'; /** Days with the emergency button, extra minutes, or no shield at all. */ hard: number; day: number; /** "Used up is used up" may help more: it was the extra minutes. */ lock: boolean }
  | { kind: 'fits' }
);

export type Answers = {
  /** The Sunday that was answered last. */
  answered: string | null;
  /** When each app was asked about, and what they said no to: "pkg|less". */
  asked: Record<string, string>;
  no: Record<string, string>;
};
export const NO_ANSWERS: Answers = { answered: null, asked: {}, no: {} };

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

export function weekQuestion({ apps, log, usage, answers, now, sunday = questionDay(now) }: {
  apps: AgreedApp[];
  log: DealLog;
  usage: DayUsage[];
  answers: Answers;
  now: Date;
  sunday?: string | null;
}): WeekQuestion | null {
  if (sunday === null || answers.answered === sunday) return null;
  const week = Array.from({ length: DAYS }, (_, i) => daysAgo(sunday, DAYS - i));
  const byKey = new Map(usage.map((d) => [d.key, d]));
  const asked: (WeekQuestion & { weight: number })[] = [];
  for (const { pkg, saved } of apps) {
    const deal = dealOn(saved, dealDay(now));
    // Nothing to count, or changed so lately that the week says nothing about it.
    if (!deal.day || saved.next || dayKey(new Date(saved.changedAt)) > daysAgo(sunday, ENOUGH_DAYS)) continue;
    const days = week.filter((d) => d > saved.started && (log[d]?.[pkg] || (byKey.get(d)?.total ?? 0) > 0));
    if (days.length < ENOUGH_DAYS) continue;
    const used = days.map((d) => (log[d]?.[pkg]?.spent ?? 0) / 60_000).sort((a, b) => a - b);
    const total = used.reduce((a, b) => a + b, 0);
    const hard = days.filter((d) => dayMark(saved, log[d]?.[pkg], byKey.get(d)?.perPackage[pkg] ?? 0, d) !== 'kept').length;
    // To five minutes: "22 was enough" is nothing to agree on.
    const enough = Math.ceil(used[used.length - 2]! / 5) * 5;
    const refused = (kind: string) => (answers.no[`${pkg}|${kind}`] ?? '') > daysAgo(sunday, NO_DAYS);
    if (hard >= HARD_DAYS) {
      // Said no to one more, or there is no more: then a hard week needs no "it fits" either.
      const day = stepDay(deal.day, true);
      const lock = !deal.lock && days.filter((d) => log[d]?.[pkg]?.extras).length >= HARD_DAYS;
      if (day !== null && !refused('more')) asked.push({ kind: 'more', pkg, deal, hard, day, lock, weight: 1e6 + hard });
    } else if (hard === 0 && less(enough) < deal.day && !refused('less')) {
      asked.push({ kind: 'less', pkg, deal, enough, day: less(enough), weight: 1e3 + deal.day - less(enough) });
    } else {
      // Nothing to change: the app that was not asked about for longest, then the one used most.
      const since = answers.asked[pkg] ? Math.min(30, Math.round((noon(sunday).getTime() - noon(answers.asked[pkg]!).getTime()) / 864e5)) : 31;
      asked.push({ kind: 'fits', pkg, deal, weight: since * 10 + Math.min(9, total / 10) });
    }
  }
  const best = asked.sort((a, b) => b.weight - a.weight)[0];
  if (!best) return null;
  const { weight: _w, ...question } = best;
  return question;
}

/** What is kept after an answer, so it is not asked again. */
export function answered(answers: Answers, question: WeekQuestion, sunday: string, yes: boolean): Answers {
  return {
    answered: sunday,
    asked: { ...answers.asked, [question.pkg]: sunday },
    no: yes || question.kind === 'fits' ? answers.no : { ...answers.no, [`${question.pkg}|${question.kind}`]: sunday },
  };
}
