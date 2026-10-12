import { openedPausesSince } from '@/db/repositories';
import { dayKey } from '@/lib/day';
import { inPactWindow, judgeDay, pactDayOf, pactWeek, type Pact, type PactDay, type PactVerdict } from '@/lib/pact';
import { sumPackages } from '@/lib/usage';
import * as systemUsage from '@/services/usage';

export type PactWeekDay = {
  key: string;
  date: Date;
  signed: boolean;
  today: boolean;
  day: PactDay;
  verdict: PactVerdict | null;
};

/**
 * The pact's last seven days, measured (PA3): minutes in its apps from
 * Android's log, and the times one was opened anyway in the evening window,
 * from ScreenLimit's own pause records. Days before the pact have no verdict.
 */
export async function pactWeekDays(pact: Pact, now = new Date()): Promise<PactWeekDay[]> {
  const week = pactWeek(pact, now);
  const apps = new Set(pact.apps);
  const [past, today, opened] = await Promise.all([
    systemUsage.completeDays(7, now).catch(() => []),
    systemUsage.today(now).catch(() => null),
    openedPausesSince(week[0]!.date.getTime() - 24 * 60 * 60 * 1000).catch(() => []),
  ]);
  const byKey = new Map(past.map((d) => [d.key, d]));
  if (today) byKey.set(dayKey(now), today);
  const late = new Map<string, number>();
  for (const row of opened) {
    if (!apps.has(row.package)) continue;
    const at = new Date(row.ts);
    if (!inPactWindow(pact, at)) continue;
    const key = pactDayOf(at, pact);
    late.set(key, (late.get(key) ?? 0) + 1);
  }
  return week.map((w) => {
    const usage = byKey.get(w.key);
    const day: PactDay = {
      key: w.key,
      minutes: usage ? Math.round(sumPackages(usage, apps)) : null,
      openedLate: late.get(w.key) ?? 0,
    };
    // Today's evening is still to come, so today is never "kept" yet.
    return { ...w, day, verdict: w.signed ? judgeDay(pact, day, !w.today) : null };
  });
}
