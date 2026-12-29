import { answersBetween, getSetting, sessionsBetween, setSetting } from '@/db/repositories';
import { atHour } from '@/lib/day';
import { dealDay, dealOn, stopsOn, usedOn } from '@/lib/deal';
import { isDoneForToday } from '@/lib/doneForToday';
import { markOfDay } from '@/lib/month';
import type { DayUsage } from '@/lib/usage';
import { sinceOf, useDeal } from '@/store/deal';
import { useSettings } from '@/store/settings';

import { hourOf, type DayFacts } from './rules';

/** Reads back what a day was like, for the game (./rules). Nothing is asked and nothing leaves the phone. */

type Span = [from: number, to: number];

/** "Shield up" that was ended early is no longer in the table: how long it stood, per day of the agreement. */
const EARLY = 'shieldTimes';
const KEEP = 60;

export async function keepShieldTime(from: number, to: number): Promise<void> {
  const day = dealDay(new Date(from));
  const kept = await getSetting<Record<string, Span[]>>(EARLY, {});
  const days = Object.entries({ ...kept, [day]: [...(kept[day] ?? []), [from, to] as Span] }).sort(([a], [b]) => a.localeCompare(b));
  await setSetting(EARLY, Object.fromEntries(days.slice(-KEEP)));
}

/** Two at the same time are not twice as long. In whole minutes. */
function minutesTogether(spans: Span[]): number {
  let ms = 0;
  let until = 0;
  for (const [from, to] of [...spans].sort((a, b) => a[0] - b[0])) {
    ms += Math.max(0, to - Math.max(from, until));
    until = Math.max(until, to);
  }
  return Math.floor(ms / 60_000);
}

/** `now`: how far the day is, for the one that goes on. */
export async function factsOf(day: string, usage: DayUsage | undefined, now = new Date()): Promise<DayFacts> {
  const from = atHour(new Date(`${day}T12:00:00`), 6);
  const to = atHour(from, 6, 1);
  const over = now.getTime() >= to.getTime();
  const [answers, sessions, early] = await Promise.all([answersBetween(from, to), sessionsBetween(from, to), getSetting<Record<string, Span[]>>(EARLY, {})]);
  const s = useDeal.getState();
  const { saved, apps, log } = s;
  const mine = Object.keys(apps);
  const visit = !over && s.visit && apps[s.visit.pkg] ? Math.max(0, now.getTime() - (sinceOf(s, s.visit.pkg, now) ?? now.getTime())) / 60_000 : 0;
  const used = (saved ? usedOn(log, saved, apps, day) : null) ?? { used: 0, agreed: null };
  const opened = answers.filter((a) => (a.outcome === 'opened' || a.outcome === 'intention') && apps[a.package]).map((a) => hourOf(new Date(a.ts), day));
  const usual = useSettings.getState().baseline?.perAppDailyMinutes ?? {};
  const spans = [...sessions.filter((x) => !isDoneForToday(x)).map((x): Span => [x.startedAt, Math.min(x.endsAt, now.getTime())]), ...(early[day] ?? [])];
  return {
    day,
    mark: over && saved ? markOfDay({ saved, apps }, log, usage, day) : null,
    agreed: used.agreed ?? (saved ? dealOn(saved, day).day : null),
    used: used.used + visit,
    usual: mine.reduce((sum, p) => sum + (usual[p] ?? 0), 0),
    // Not opened after all, or stopped when the shield came.
    walked: answers.filter((a) => a.outcome === 'let-go' || a.outcome === 'alternative').length + stopsOn(log, [day]),
    ideas: mine.reduce((sum, p) => sum + Object.values(log[day]?.[p]?.did ?? {}).reduce((a, b) => a + b, 0), 0),
    shield: minutesTogether(spans),
    first: opened[0] ?? null,
    last: opened[opened.length - 1] ?? null,
  };
}
