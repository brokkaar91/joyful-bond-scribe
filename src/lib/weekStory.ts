import type { LabArm, LabArmId } from './lab';
import { SAME_VISIT_GAP_MS, averageDaily, fullDaysSince, type DayUsage, type Interval } from './usage';
import { MIN_PACE_DAYS, yearsLost } from './years';

/**
 * The week report (Geoff, 2026-12-07: WR2A, one screen instead of the ten of
 * WS1–WS10). The most valuable things about the last seven complete days,
 * built only from what the phone measured. A tile without enough data is left
 * out instead of filled with a guess. Everything here is pure; the screen and
 * the share image read the result.
 */

export type StoryScreenId = 'number' | 'days' | 'hour' | 'reach' | 'autopilot' | 'wins' | 'pause' | 'best' | 'years' | 'spent';

export type SpentOn = 'sport' | 'sleep' | 'friends' | 'study' | 'reading' | 'outside' | 'other';
export const SPENT_ON: SpentOn[] = ['sport', 'sleep', 'friends', 'study', 'reading', 'outside', 'other'];

export type StoryDay = {
  key: string;
  /** Minutes in the chosen apps. */
  total: number;
  /** Minutes in the apps with a limit, when not all of them have one. */
  limited?: number;
  /** The phone logged use that day. False means no data (phone off, log gone), which is not the same as 0 minutes. */
  measured?: boolean;
  /** A full day with ScreenLimit: only those can win time back or keep to a limit. */
  counts?: boolean;
};

export type StoryInput = {
  /** The seven complete days, oldest first: minutes in the chosen apps. */
  days: StoryDay[];
  /** The seven days before those. */
  previousDays: StoryDay[];
  /** Visits to the chosen apps during the seven days (local times). */
  intervals: Interval[];
  /** The daily limit (app timers together), 0 when none is set. */
  limitMin: number;
  /** Minutes a day in the chosen apps before ScreenLimit, 0 when unknown. */
  beforeDaily: number;
  pauses: { total: number; letGo: number };
  scrollsStopped: number;
  ai: { thoughtFirst: number; solvedAlone: number };
  labArms: LabArm[];
  /** Daily averages of earlier weeks, oldest first, this week left out. */
  history: { week: string; avg: number }[];
  /** "Time back" goal in minutes a week, 0 when none. */
  goalWeekly: number;
  age: number;
  spentOn: SpentOn[];
  /** Minutes per chosen app this week and the week before. */
  apps?: AppWeek[];
  /** Opens a day from Android's own counts, this week and the week before; null when it gave none. */
  opensPerDay?: { now: number | null; previous: number | null };
};

export type AppWeek = { pkg: string; label: string; minutes: number; previous: number };

export type Visit = { pkg: string; start: number; end: number };

export type WeekStory = {
  range: { first: string; last: string };
  avg: number;
  previousAvg: number;
  before: number;
  /** Minutes won back this week against "before"; 0 when unknown or none. */
  wonBack: number;
  days: { key: string; total: number; previous: number }[];
  best: number;
  hardest: number;
  /** Days at or under the limit, null without a limit. */
  onTrack: number | null;
  /** Minutes per day (rows, like `days`) and hour (0–23). */
  heat: number[][];
  peak: { hour: number; scope: 'weekdays' | 'weekend' | 'all' } | null;
  reach: { perDay: number[]; average: number; gapMin: number | null; longest: Visit | null };
  autopilot: { quick: number; share: number };
  wins: { letGo: number; pauses: number; thoughtFirst: number; solvedAlone: number; scrollsStopped: number };
  pause: { id: LabArmId; rate: number; n: number }[];
  weeks: { week: string; avg: number }[];
  bestWeek: boolean;
  improvingStreak: number;
  goalStreak: number;
  years: { before: number; now: number; back: number } | null;
  spentOn: SpentOn[];
  screens: StoryScreenId[];
  /** The apps that took the time, biggest first; the rest folded into one `other` row. */
  apps: (AppWeek & { other: boolean })[];
  /** Minutes in the chosen apps per hour of the day (0–23), the week together. */
  hours: number[];
  /** Per day: within the daily limit or not; null without a limit or without data that day. */
  timerDays: (boolean | null)[];
  /** Opens a day, and the week before when known. */
  opens: { now: number; previous: number | null };
  /** Won back this week minus won back the week before; null when either is unknown. */
  wonBackChange: number | null;
  /** Both weeks were measured about as completely, so minutes may be put side by side. */
  comparable: boolean;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
/** A visit shorter than this is "on autopilot": opened and put away. */
export const QUICK_VISIT_MS = 60_000;
/** Lab arms need this many pauses before they say anything. */
const MIN_ARM_TRIES = 3;
/** With fewer measured days than this, a week says too little to compare with. */
const MIN_WEEK_DAYS = 4;

function mean(xs: number[]): number {
  return xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length;
}

function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Local midnight of a "YYYY-MM-DD" key. */
export function keyStart(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, m! - 1, d!).getTime();
}

/** Intervals of one app, with gaps under a minute and no other app between, joined into visits. */
export function visits(intervals: Interval[]): Visit[] {
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const out: Visit[] = [];
  for (const iv of sorted) {
    const last = out[out.length - 1];
    if (last && last.pkg === iv.pkg && iv.start - last.end < SAME_VISIT_GAP_MS) last.end = Math.max(last.end, iv.end);
    else out.push({ pkg: iv.pkg, start: iv.start, end: iv.end });
  }
  return out;
}

/** Minutes per day row and hour, splitting visits at each hour. */
export function heatmap(intervals: Interval[], dayKeys: string[]): number[][] {
  const starts = dayKeys.map(keyStart);
  const grid = dayKeys.map(() => Array.from({ length: 24 }, () => 0));
  for (const iv of intervals) {
    let t = iv.start;
    while (t < iv.end) {
      const d = new Date(t);
      const nextHour = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime();
      const until = Math.min(iv.end, nextHour);
      const row = starts.findIndex((s, i) => t >= s && t < (starts[i + 1] ?? s + DAY_MS));
      if (row >= 0) grid[row]![d.getHours()]! += (until - t) / 60_000;
      t = until;
    }
  }
  return grid;
}

/** The busiest hour of the week, and whether it is a weekday or weekend thing. */
export function peakHour(grid: number[][], dayKeys: string[]): WeekStory['peak'] {
  const sums = Array.from({ length: 24 }, (_, h) => grid.reduce((a, row) => a + (row[h] ?? 0), 0));
  const top = Math.max(...sums);
  if (top < 10) return null;
  const hour = sums.indexOf(top);
  const isWeekend = dayKeys.map((k) => [0, 6].includes(new Date(keyStart(k)).getDay()));
  const weekday = mean(grid.filter((_, i) => !isWeekend[i]).map((r) => r[hour] ?? 0));
  const weekend = mean(grid.filter((_, i) => isWeekend[i]).map((r) => r[hour] ?? 0));
  const scope = weekday > weekend * 2 ? 'weekdays' : weekend > weekday * 2 ? 'weekend' : 'all';
  return { hour, scope };
}

/** Let-go rate per kind of pause, best first, for kinds tried often enough. */
export function pauseRanking(arms: LabArm[]): WeekStory['pause'] {
  return arms
    .map((a) => {
      const n = Math.max(0, a.alpha + a.beta - 2);
      return { id: a.id, n, rate: n > 0 ? (a.alpha - 1) / n : 0 };
    })
    .filter((a) => a.n >= MIN_ARM_TRIES)
    .sort((a, b) => b.rate - a.rate);
}

/** The biggest apps first; past `max` rows the smallest are folded into one "other" row. */
export function appSplit(apps: AppWeek[], max = 4): WeekStory['apps'] {
  const used = apps.filter((a) => a.minutes > 0 || a.previous > 0).sort((a, b) => b.minutes - a.minutes);
  if (used.length <= max) return used.map((a) => ({ ...a, other: false }));
  const keep = used.slice(0, max - 1).map((a) => ({ ...a, other: false }));
  const rest = used.slice(max - 1);
  return [
    ...keep,
    {
      pkg: '',
      label: '',
      minutes: rest.reduce((s, a) => s + a.minutes, 0),
      previous: rest.reduce((s, a) => s + a.previous, 0),
      other: true,
    },
  ];
}

/**
 * The daily average of each earlier week, counted back in blocks of seven from
 * this one, oldest first. A week with days before ScreenLimit is "before", not
 * a ScreenLimit week, and one with hardly any data says nothing.
 */
export function weekHistory(earlier: DayUsage[], chosen: ReadonlySet<string>, startedAt: number): { week: string; avg: number }[] {
  const out: { week: string; avg: number }[] = [];
  for (let end = earlier.length; end >= 7; end -= 7) {
    const block = earlier.slice(end - 7, end);
    if (fullDaysSince(block, startedAt).length < 7) break;
    const { minutes, days } = averageDaily(block, chosen);
    if (days >= MIN_WEEK_DAYS) out.unshift({ week: block[0]!.key, avg: minutes });
  }
  return out;
}

export function buildWeekStory(input: StoryInput): WeekStory {
  const keys = input.days.map((d) => d.key);
  const totals = input.days.map((d) => d.total);
  const isMeasured = (d: StoryDay) => d.measured ?? d.total > 0;
  const isOurs = (d: StoryDay) => isMeasured(d) && (d.counts ?? true);
  // Averages over the days there is data for: a day the phone was off, or that
  // Android had already forgotten, is not a day of 0 minutes.
  const known = input.days.filter(isMeasured);
  const knownBefore = input.previousDays.filter(isMeasured);
  const avg = Math.round(mean(known.map((d) => d.total)));
  const previousAvg = knownBefore.length >= MIN_WEEK_DAYS ? Math.round(mean(knownBefore.map((d) => d.total))) : 0;
  const before = Math.round(input.beforeDaily);
  // The same rule as everywhere in the app (timeBack in usage.ts): per full day
  // since the start, never below zero for a day above "before".
  const wonOn = (d: StoryDay) => Math.max(0, before - d.total);
  const ours = input.days.filter(isOurs);
  const oursBefore = input.previousDays.filter(isOurs);
  const wonBack = before > 0 ? Math.round(ours.reduce((sum, d) => sum + wonOn(d), 0)) : 0;

  const days = input.days.map((d, i) => ({ key: d.key, total: d.total, previous: input.previousDays[i]?.total ?? 0 }));
  const lowest = Math.min(...known.map((d) => d.total));
  const best = known.length > 0 ? input.days.findIndex((d) => isMeasured(d) && d.total === lowest) : 0;
  const hardest = totals.indexOf(Math.max(...totals));
  const timerDays = input.days.map((d) => (input.limitMin > 0 && isOurs(d) ? (d.limited ?? d.total) <= input.limitMin : null));
  const onTrack = input.limitMin > 0 ? timerDays.filter((d) => d === true).length : null;

  const heat = heatmap(input.intervals, keys);
  const peak = peakHour(heat, keys);

  const vs = visits(input.intervals);
  const starts = keys.map(keyStart);
  const perDay = keys.map((_, i) => vs.filter((v) => v.start >= starts[i]! && v.start < (starts[i + 1] ?? starts[i]! + DAY_MS)).length);
  const gaps: number[] = [];
  for (let i = 1; i < vs.length; i++) {
    const gap = vs[i]!.start - vs[i - 1]!.end;
    // Overnight is not "coming back"; only gaps within a few hours count.
    if (gap > 0 && gap < 4 * HOUR_MS) gaps.push(gap / 60_000);
  }
  const gap = median(gaps);
  const longest = vs.reduce<Visit | null>((a, v) => (!a || v.end - v.start > a.end - a.start ? v : a), null);
  const quick = vs.filter((v) => v.end - v.start < QUICK_VISIT_MS).length;

  const pause = pauseRanking(input.labArms);

  const weeks = [...input.history, { week: keys[0] ?? '', avg }];
  const earlier = input.history.map((w) => w.avg);
  const bestWeek = earlier.length > 0 && avg < Math.min(...earlier);
  let improvingStreak = 0;
  for (let i = weeks.length - 1; i > 0 && weeks[i]!.avg < weeks[i - 1]!.avg; i--) improvingStreak++;
  let goalStreak = 0;
  if (input.goalWeekly > 0 && before > 0) {
    for (let i = weeks.length - 1; i >= 0 && (before - weeks[i]!.avg) * 7 >= input.goalWeekly; i--) goalStreak++;
  }

  const age = input.age;
  // "Kept up" is about the days with ScreenLimit, not the ones before it.
  const oursAvg = mean(ours.map((d) => d.total));
  const years =
    ours.length >= MIN_PACE_DAYS && before > oursAvg && age > 0 && age < 80
      ? (() => {
          const b = yearsLost(before / 60, age);
          const n = yearsLost(oursAvg / 60, age);
          return { before: b, now: n, back: b - n };
        })()
      : null;

  const measured = known.length;
  const total = totals.reduce((a, b) => a + b, 0);
  const screens: StoryScreenId[] = [];
  if (before > 0 || previousAvg > 0) screens.push('number');
  if (measured >= 4) screens.push('days');
  if (peak && total >= 60) screens.push('hour');
  if (vs.length >= 7) screens.push('reach');
  if (vs.length >= 10 && quick > 0) screens.push('autopilot');
  if (input.pauses.total > 0 || input.ai.thoughtFirst > 0 || input.scrollsStopped > 0) screens.push('wins');
  if (pause.length >= 2) screens.push('pause');
  if (input.history.length > 0) screens.push('best');
  if (years && years.back >= 0.1) screens.push('years');
  screens.push('spent');

  return {
    range: { first: keys[0] ?? '', last: keys[keys.length - 1] ?? '' },
    avg,
    previousAvg,
    before,
    wonBack,
    days,
    best,
    hardest,
    onTrack,
    heat,
    peak,
    reach: { perDay, average: Math.round(mean(perDay)), gapMin: gap === null ? null : Math.round(gap), longest },
    autopilot: { quick, share: vs.length > 0 ? quick / vs.length : 0 },
    wins: {
      letGo: input.pauses.letGo,
      pauses: input.pauses.total,
      thoughtFirst: input.ai.thoughtFirst,
      solvedAlone: input.ai.solvedAlone,
      scrollsStopped: input.scrollsStopped,
    },
    pause,
    weeks,
    bestWeek,
    improvingStreak,
    goalStreak,
    years,
    spentOn: input.spentOn,
    screens,
    apps: appSplit(input.apps ?? []),
    hours: Array.from({ length: 24 }, (_, h) => Math.round(heat.reduce((a, row) => a + (row[h] ?? 0), 0))),
    timerDays,
    opens: {
      now: input.opensPerDay?.now ?? Math.round(mean(perDay)),
      previous: input.opensPerDay?.previous ?? null,
    },
    // Per day times seven, so a week with a day less is not called a worse one.
    wonBackChange:
      before > 0 && ours.length >= MIN_WEEK_DAYS && oursBefore.length >= MIN_WEEK_DAYS
        ? Math.round((mean(ours.map(wonOn)) - mean(oursBefore.map(wonOn))) * 7)
        : null,
    comparable: knownBefore.length >= MIN_WEEK_DAYS && Math.abs(knownBefore.length - known.length) <= 1,
  };
}
