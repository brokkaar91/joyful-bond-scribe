import { usageByDay } from '@/lib/iphoneUsage';
import type { DayUsage } from '@/lib/usage';
import { ScreenTime } from '@/native/ScreenTimeNative';

export type DayWindow = { key: string; start: Date; end: Date };

export const LOOKBACK_MS = 6 * 60 * 60 * 1000;

/** The days, and where Apple's numbers begin. All zero without permission for them (or outside the EU). */
export async function readLog(days: DayWindow[], now: Date): Promise<{ days: DayUsage[]; logStart: number }> {
  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last) return { days: [], logStart: Infinity };
  const to = new Date(Math.min(last.end.getTime(), now.getTime()));
  const hours = ScreenTime.permission() === 'data' ? await ScreenTime.usage(first.start, to) : [];
  return { days: usageByDay(hours, days), logStart: hours.reduce((min, h) => Math.min(min, h.start), Infinity) };
}
