import { calendarDaysBetween, dayKey, lastCompleteDays, lastDays } from '@/lib/day';
import { lastNightWindow, lateNight, type LateNight } from '@/lib/lastNight';
import { dailyUsage, foregroundIntervals, fullDaysSince, type DayUsage, type Interval } from '@/lib/usage';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { storeDays, storedDays } from '@/services/dayStore';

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

/** The days, and where Android's log begins: a day that starts before that is cut off. */
async function readLog(days: DayWindow[], now: Date): Promise<{ days: DayUsage[]; logStart: number }> {
  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last) return { days: [], logStart: Infinity };
  const from = first.start.getTime() - LOOKBACK_MS;
  const to = Math.min(last.end.getTime(), now.getTime());
  const { events, ignored } = await PauseLoopNative.getUsageEvents(new Date(from), new Date(to));
  const intervals = foregroundIntervals(events, from, to, ignored);
  return { days: dailyUsage(intervals, days), logStart: events.reduce((min, e) => Math.min(min, e.t), Infinity) };
}

async function read(days: DayWindow[], now: Date): Promise<DayUsage[]> {
  return (await readLog(days, now)).days;
}

/**
 * The last `n` complete days, oldest first. Cached per day: a day not seen
 * before comes from the days we kept ourselves, and only then from Android,
 * which forgets them after about a week.
 */
export async function completeDays(n: number, now = new Date()): Promise<DayUsage[]> {
  const today = dayKey(now);
  if (cacheDay !== today) {
    completeCache.clear();
    cacheDay = today;
  }
  const days = lastCompleteDays(n, now);
  let missing = days.filter((d) => !completeCache.has(d.key));
  if (missing.length > 0) {
    const kept = await storedDays(missing[0]!.key, missing[missing.length - 1]!.key).catch(() => []);
    for (const day of kept) completeCache.set(day.key, day);
    missing = days.filter((d) => !completeCache.has(d.key));
  }
  if (missing.length > 0) {
    // One query covering the whole missing range, from its first to last day.
    const firstMissing = missing[0]!.key;
    const lastMissing = missing[missing.length - 1]!.key;
    const range = days.filter((d) => d.key >= firstMissing && d.key <= lastMissing);
    const { days: fresh, logStart } = await readLog(range, now);
    const whole: DayUsage[] = [];
    for (const day of fresh) {
      if (day.total <= 0 || completeCache.has(day.key)) continue;
      completeCache.set(day.key, day);
      // The oldest day in the log can be cut off halfway; that one is not kept.
      const start = range.find((d) => d.key === day.key)!.start.getTime();
      if (logStart < start) whole.push(day);
    }
    await storeDays(whole).catch(() => undefined);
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

/** Yesterday up to the same time of day as now, for "3 fewer than yesterday by now". */
export async function yesterdayByNow(now = new Date()): Promise<DayUsage | null> {
  const [day] = lastCompleteDays(1, now);
  if (!day) return null;
  const until = new Date(day.start.getFullYear(), day.start.getMonth(), day.start.getDate(), now.getHours(), now.getMinutes());
  const [usage] = await read([{ ...day, end: until }], now);
  return usage ?? null;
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
  const days = Math.min(maxDays, Math.max(0, calendarDaysBetween(new Date(since), now)));
  return fullDaysSince(await completeDays(days, now), since);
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

/** Which app was in front when, between two moments, as far back as Android's log goes. */
export async function intervalsBetween(from: number, to: number): Promise<Interval[]> {
  const { events, ignored } = await PauseLoopNative.getUsageEvents(new Date(from - LOOKBACK_MS), new Date(to));
  return foregroundIntervals(events, from - LOOKBACK_MS, to, ignored);
}

/** For tests, "Delete everything" and the moment usage access is given: forget what was cached. */
export function clearUsageCache(): void {
  completeCache.clear();
  cacheDay = '';
}
