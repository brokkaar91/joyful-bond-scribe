import { dailyUsage, foregroundIntervals, type DayUsage } from '@/lib/usage';
import { PauseLoopNative } from '@/native/PauseLoopNative';

export type DayWindow = { key: string; start: Date; end: Date };

/**
 * Events are fetched from this long before the first day, so a session already
 * running at midnight keeps its real start instead of being cut at 00:00.
 * The extra hours are never counted: only the requested days are returned.
 */
export const LOOKBACK_MS = 6 * 60 * 60 * 1000;

/** The days, and where Android's log begins: a day that starts before that is cut off. */
export async function readLog(days: DayWindow[], now: Date): Promise<{ days: DayUsage[]; logStart: number }> {
  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last) return { days: [], logStart: Infinity };
  const from = first.start.getTime() - LOOKBACK_MS;
  const to = Math.min(last.end.getTime(), now.getTime());
  const { events, ignored } = await PauseLoopNative.getUsageEvents(new Date(from), new Date(to));
  const intervals = foregroundIntervals(events, from, to, ignored);
  return { days: dailyUsage(intervals, days), logStart: events.reduce((min, e) => Math.min(min, e.t), Infinity) };
}
