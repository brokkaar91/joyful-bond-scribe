import { dayKey, endOfDay, lastCompleteDays, lastDays, startOfDay } from '@/lib/day';
import { lastNightWindow, lateNight, type LateNight } from '@/lib/lastNight';
import { earlierVisits, visitsFor, type Visit } from '@/lib/todayVisits';
import { dailyUsage, foregroundIntervals, type DayUsage } from '@/lib/usage';
import { PauseLoopNative } from '@/native/PauseLoopNative';

/**
 * The one place screen time comes from: Android's own usage log.
 *
 * The app used to rebuild usage from the foreground events it saw itself, which
 * misses everything while its JavaScript is not running and started empty on
 * install — the years screen read that empty table. Every screen now reads the
 * same numbers from here.
 */

type DayWindow = { key: string; start: Date; end: Date };

/**
 * Events are fetched from this long before the first day, so a session already
 * running at midnight keeps its real start instead of being cut at 00:00.
 * The extra hours are never counted: only the requested days are returned.
 */
const LOOKBACK_MS = 6 * 60 * 60 * 1000;

/**
 * Complete days never change again, so they are cached until the date moves on.
 * An empty day is not cached: it is what Android returns before usage access is
 * given, and caching it hid the person's real week right after they allowed it.
 */
const completeCache = new Map<string, DayUsage>();
let cacheDay = '';

async function read(days: DayWindow[], now: Date): Promise<DayUsage[]> {
  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last) return [];
  const from = first.start.getTime() - LOOKBACK_MS;
  const to = Math.min(last.end.getTime(), now.getTime());
  const { events, ignored } = await PauseLoopNative.getUsageEvents(new Date(from), new Date(to));
  const intervals = foregroundIntervals(events, from, to, ignored);
  return dailyUsage(intervals, days);
}

/**
 * The last `n` complete days, oldest first. Cached per day: only days not seen
 * before are asked of Android.
 */
export async function completeDays(n: number, now = new Date()): Promise<DayUsage[]> {
  const today = dayKey(now);
  if (cacheDay !== today) {
    completeCache.clear();
    cacheDay = today;
  }
  const days = lastCompleteDays(n, now);
  const missing = days.filter((d) => !completeCache.has(d.key));
  if (missing.length > 0) {
    // One query covering the whole missing range, from its first to last day.
    const firstMissing = missing[0]!;
    const lastMissing = missing[missing.length - 1]!;
    const range = days.filter((d) => d.key >= firstMissing.key && d.key <= lastMissing.key);
    for (const day of await read(range, now)) {
      if (day.total > 0) completeCache.set(day.key, day);
      else completeCache.delete(day.key);
    }
  }
  return days.map((d) => completeCache.get(d.key) ?? { key: d.key, perPackage: {}, total: 0 });
}

/**
 * The `n` complete days before `until` (the day ScreenLimit was set up),
 * oldest first — the "before" week. Not cached: it is read once.
 */
export async function completeDaysBefore(n: number, until: number): Promise<DayUsage[]> {
  return read(lastCompleteDays(n, new Date(until)), new Date(until));
}

/** Today so far. Never cached — it changes every minute. */
export async function today(now = new Date()): Promise<DayUsage> {
  const [day] = await read(lastDays(1, now), now);
  return day ?? { key: dayKey(now), perPackage: {}, total: 0 };
}

/** The last seven days including today, oldest first — the week view. */
export async function week(now = new Date()): Promise<DayUsage[]> {
  const [past, current] = await Promise.all([completeDays(6, now), today(now)]);
  return [...past, current];
}

/**
 * Complete days since `since` (the install), capped at `maxDays`. These are the
 * days "time back" is measured over; the day of install itself is partial and
 * left out.
 */
export async function daysSince(since: number, maxDays: number, now = new Date()): Promise<DayUsage[]> {
  // Calendar arithmetic: the install day can be 23 or 25 hours long.
  const firstFull = endOfDay(new Date(since)).getTime();
  const days = await completeDays(maxDays, now);
  return days.filter((d) => {
    const [y, m, dd] = d.key.split('-').map(Number);
    return new Date(y!, m! - 1, dd!).getTime() >= firstFull;
  });
}

/**
 * The pull app that was open latest last night, if after 23:00 ("Last night
 * you were on TikTok until 00:48"). From Android's log; null when there was
 * no late night, or nothing could be read.
 */
export async function lastNightUse(isPull: (pkg: string) => boolean, now = new Date()): Promise<LateNight | null> {
  const night = lastNightWindow(now);
  const from = night.start - LOOKBACK_MS;
  const to = Math.min(night.end, now.getTime());
  const { events, ignored } = await PauseLoopNative.getUsageEvents(new Date(from), new Date(to));
  return lateNight(foregroundIntervals(events, from, to, ignored), isPull, now);
}

/**
 * Every earlier visit to one app today, for the timeline on the pause. The
 * visit the pause stands in front of is left out: that one is "now".
 */
export async function visitsToday(pkg: string, now = new Date()): Promise<Visit[]> {
  const from = startOfDay(now).getTime();
  const to = now.getTime();
  const { events, ignored } = await PauseLoopNative.getUsageEvents(new Date(from), now);
  return earlierVisits(visitsFor(foregroundIntervals(events, from, to, ignored), pkg), to);
}

/** For tests, "Delete everything" and the moment usage access is given: forget what was cached. */
export function clearUsageCache(): void {
  completeCache.clear();
  cacheDay = '';
}
