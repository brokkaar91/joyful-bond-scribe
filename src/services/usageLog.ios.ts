import { endOfDay, startOfDay } from '@/lib/day';
import { usageByDay, type HourOfUse } from '@/lib/iphoneUsage';
import { inTime } from '@/lib/patience';
import type { DayUsage } from '@/lib/usage';
import { ScreenTime } from '@/native/ScreenTimeNative';

export type DayWindow = { key: string; start: Date; end: Date };

export const LOOKBACK_MS = 6 * 60 * 60 * 1000;

/**
 * A question to Apple about a stretch of time. The answer can take a while, be a
 * refusal, or never come at all (the simulator, 2026-12-24), and several screens ask
 * the same thing at the same moment. So a question is shared, nobody waits for long,
 * and the last answer stands in for a missing one.
 */
type Question = { from: number; to: number; at: number; hours: HourOfUse[] | null; answer: Promise<HourOfUse[]> };

/** The newest first. */
let questions: Question[] = [];
const FRESH_MS = 30_000;
const PATIENT_MS = 8000;
const IMPATIENT_MS = 1000;
/** An iPhone that did not answer in time gets less of it, until it does. */
let patience = PATIENT_MS;

/** The days, and where Apple's numbers begin. All zero without permission for them (or outside the EU). */
export async function readLog(days: DayWindow[], _now: Date): Promise<{ days: DayUsage[]; logStart: number }> {
  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last) return { days: [], logStart: Infinity };
  const hours = ScreenTime.permission() === 'data' ? await hoursOf(first.start.getTime() - LOOKBACK_MS, last.end.getTime()) : [];
  return { days: usageByDay(hours, days), logStart: hours.reduce((min, h) => Math.min(min, h.start), Infinity) };
}

async function hoursOf(from: number, to: number): Promise<HourOfUse[]> {
  const now = Date.now();
  // Asked before those days were over, an answer is only good for a day that still runs.
  const covers = (q: Question) => q.from <= from && q.to >= to && (q.at >= to || to > now);
  // Nothing at all can be a phone that is not ready yet, right after permission: ask again.
  const question = questions.find((q) => covers(q) && now - q.at < FRESH_MS && q.hours?.length !== 0) ?? ask(from, to, now);
  const answer = await inTime(question.answer, question.at + patience - now, 'late' as const).catch(() => null);
  if (answer === 'late') patience = IMPATIENT_MS;
  else if (answer) return answer;
  return questions.find((q) => covers(q) && q.hours?.length)?.hours ?? [];
}

function ask(from: number, to: number, now: number): Question {
  const today = startOfDay(new Date(now));
  if (to <= today.getTime()) {
    // The screens want the last six days and the last seven at once: one question for both.
    const week = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7);
    from = Math.min(from, week.getTime() - LOOKBACK_MS);
    to = today.getTime();
  } else {
    to = endOfDay(today).getTime();
  }
  const question: Question = {
    from,
    to,
    at: now,
    hours: null,
    answer: ScreenTime.usage(new Date(from), new Date(Math.min(to, now))).then(
      (hours) => {
        patience = PATIENT_MS;
        return (question.hours = hours);
      },
      (refusal: unknown) => {
        questions = questions.filter((q) => q !== question);
        throw refusal;
      },
    ),
  };
  questions = [question, ...questions].slice(0, 6);
  return question;
}
