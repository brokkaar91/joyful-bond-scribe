import { SAME_VISIT_MS } from '@/config/constants';

import { addDays, dayKey, splitByDay, startOfDay } from './day';

/**
 * Screen time, computed from Android's own usage events.
 *
 * Android is the source of truth for how long each app was in front. The native
 * module only hands over the raw events (see UsageReader.kt); every rule for
 * turning them into minutes lives here, where it can be tested.
 *
 * The rules, and the traps they avoid:
 *
 * - Only RESUMED and PAUSED open and close a session. Android also sends
 *   STOPPED right after PAUSED; counting that as a second "close" is exactly
 *   the bug that inflated the old totals by days, so it is never sent.
 * - An app with several activities (a feed and a viewer on top of it) is one
 *   session while any of its activities is resumed — never counted twice.
 * - A PAUSED with no RESUMED before it means the app was already in front when
 *   the retained event log begins. Its session starts at the previous event of
 *   any other app, not at the start of the window: if Android trimmed its log,
 *   starting at the window would invent days of use.
 * - Screen off and shutdown close every open session, so an app left in front
 *   when the phone was locked or rebooted does not run on for days.
 * - A session still open at the end of the window counts up to that end, so
 *   "today" includes whatever is on screen right now.
 */

export type UsageEventKind = 'resume' | 'pause' | 'screenOff';

export type UsageEvent = {
  pkg: string;
  /** Identifies the activity within the app (a hash of its class name). */
  component: number;
  kind: UsageEventKind;
  t: number;
};

export type Interval = { pkg: string; start: number; end: number };

export type DayUsage = {
  key: string;
  /** Minutes per package. */
  perPackage: Record<string, number>;
  /** Minutes across all packages (not ignored ones). */
  total: number;
  /** How often each package was opened this day (see countOpens). */
  opens?: Record<string, number>;
};

type PackageState = { open: Set<number>; since: number | null };

/** Turn raw events into foreground intervals, clamped to the window. */
export function foregroundIntervals(
  events: UsageEvent[],
  windowStart: number,
  windowEnd: number,
  ignore: ReadonlySet<string> = new Set(),
): Interval[] {
  // Array#sort is stable, so events with equal timestamps keep Android's order.
  const sorted = events
    .filter((e) => e.t >= windowStart && e.t <= windowEnd)
    .sort((a, b) => a.t - b.t);

  const state = new Map<string, PackageState>();
  const seen = new Set<string>();
  const out: Interval[] = [];
  let previousT: number | null = null;

  const close = (pkg: string, start: number, end: number) => {
    const s = Math.max(start, windowStart);
    const e = Math.min(end, windowEnd);
    if (e > s) out.push({ pkg, start: s, end: e });
  };

  for (const event of sorted) {
    if (event.kind === 'screenOff') {
      for (const [pkg, st] of state) {
        if (st.open.size > 0 && st.since !== null) close(pkg, st.since, event.t);
        st.open.clear();
        st.since = null;
      }
      previousT = event.t;
      continue;
    }

    if (ignore.has(event.pkg)) {
      previousT = event.t;
      continue;
    }

    let st = state.get(event.pkg);
    if (!st) {
      st = { open: new Set(), since: null };
      state.set(event.pkg, st);
    }
    const firstForPackage = !seen.has(event.pkg);
    seen.add(event.pkg);

    if (event.kind === 'resume') {
      if (st.open.size === 0) st.since = event.t;
      st.open.add(event.component);
    } else if (st.open.has(event.component)) {
      st.open.delete(event.component);
      if (st.open.size === 0 && st.since !== null) {
        close(event.pkg, st.since, event.t);
        st.since = null;
      }
    } else if (firstForPackage && st.open.size === 0) {
      // Already in front when the log begins; see the header comment.
      close(event.pkg, previousT ?? windowStart, event.t);
    }
    // Any other pause is a stray (a second activity closing late) and adds nothing.

    previousT = event.t;
  }

  for (const [pkg, st] of state) {
    if (st.open.size > 0 && st.since !== null) close(pkg, st.since, windowEnd);
  }
  return out;
}

/**
 * Coming back to the same app this soon, with nothing else in between, is the
 * same visit: an activity handing over to another, our own pause in front of
 * it (our package is ignored, so it leaves a gap), or the screen off briefly.
 */
export const SAME_VISIT_GAP_MS = SAME_VISIT_MS;

/**
 * When each app was opened: the start of every visit, where a visit is one or
 * more intervals of the same app with no other app in between and gaps under
 * SAME_VISIT_GAP_MS. Like Opal's "pickups" or Android's "times opened", but
 * per chosen app and without counting ScreenLimit's own pause as a second open.
 */
export function countOpens(intervals: Interval[]): { pkg: string; at: number }[] {
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const out: { pkg: string; at: number }[] = [];
  let lastPkg: string | null = null;
  let lastEnd = 0;
  for (const iv of sorted) {
    const sameVisit = iv.pkg === lastPkg && iv.start - lastEnd < SAME_VISIT_GAP_MS;
    if (!sameVisit) out.push({ pkg: iv.pkg, at: iv.start });
    lastEnd = sameVisit ? Math.max(lastEnd, iv.end) : iv.end;
    lastPkg = iv.pkg;
  }
  return out;
}

/** Per-day, per-package minutes. Sessions crossing midnight count on both days. */
export function dailyUsage(
  intervals: Interval[],
  days: { key: string; start: Date; end: Date }[],
): DayUsage[] {
  const ms = new Map<string, Map<string, number>>();
  for (const iv of intervals) {
    for (const slice of splitByDay(new Date(iv.start), new Date(iv.end))) {
      let day = ms.get(slice.key);
      if (!day) {
        day = new Map();
        ms.set(slice.key, day);
      }
      day.set(iv.pkg, (day.get(iv.pkg) ?? 0) + slice.ms);
    }
  }

  const opensByDay = new Map<string, Record<string, number>>();
  for (const open of countOpens(intervals)) {
    const key = dayKey(new Date(open.at));
    const day = opensByDay.get(key) ?? {};
    day[open.pkg] = (day[open.pkg] ?? 0) + 1;
    opensByDay.set(key, day);
  }

  return days.map((d) => {
    const day = ms.get(d.key) ?? new Map<string, number>();
    const perPackage: Record<string, number> = {};
    let totalMs = 0;
    for (const [pkg, value] of day) {
      perPackage[pkg] = Math.round(value / 60_000);
      totalMs += value;
    }
    // The total is rounded once, from milliseconds, so it never drifts from
    // the sum of many individually rounded apps.
    return { key: d.key, perPackage, total: Math.round(totalMs / 60_000), opens: opensByDay.get(d.key) ?? {} };
  });
}

/**
 * The days that count for ScreenLimit: from the first full day after `since`
 * (the day of setting up is partial). Only these can win time back.
 */
export function fullDaysSince<T extends { key: string }>(days: T[], since: number): T[] {
  const firstFull = dayKey(addDays(startOfDay(new Date(since)), 1));
  return days.filter((d) => d.key >= firstFull);
}

/**
 * Average minutes a day, over the days the phone was actually used.
 *
 * A day with no use at all (a new phone, a trimmed log, a day the phone was
 * off) is left out rather than counted as zero, so it cannot halve the average.
 * Pass `packages` to average only those apps; days still qualify by whole-phone
 * use, so an app ignored all week correctly averages 0.
 */
export function averageDaily(
  days: DayUsage[],
  packages?: ReadonlySet<string>,
): { minutes: number; days: number } {
  const used = days.filter((d) => d.total > 0);
  if (used.length === 0) return { minutes: 0, days: 0 };
  const sum = used.reduce((acc, d) => acc + (packages ? sumPackages(d, packages) : d.total), 0);
  return { minutes: Math.round(sum / used.length), days: used.length };
}

/**
 * Average minutes a day for every app that was used, by package — the same
 * rule as averageDaily (days with any phone use only), done in one pass.
 */
export function perPackageDaily(days: DayUsage[]): Record<string, number> {
  const used = days.filter((d) => d.total > 0);
  if (used.length === 0) return {};
  const sums: Record<string, number> = {};
  for (const day of used) {
    for (const [pkg, minutes] of Object.entries(day.perPackage)) {
      sums[pkg] = (sums[pkg] ?? 0) + minutes;
    }
  }
  const out: Record<string, number> = {};
  for (const [pkg, sum] of Object.entries(sums)) out[pkg] = Math.round(sum / used.length);
  return out;
}

export function sumPackages(day: DayUsage, packages: ReadonlySet<string>): number {
  let sum = 0;
  for (const pkg of packages) sum += day.perPackage[pkg] ?? 0;
  return sum;
}

/**
 * The "win back" options on the years screen. Offering "−2 hours a day" to
 * someone who uses the phone 90 minutes a day is the kind of number that makes
 * the whole screen untrustworthy, so options never exceed actual use.
 */
export function winBackOptions(dailyMinutes: number): number[] {
  const options = [30, 60, 120].filter((m) => m <= dailyMinutes);
  if (options.length > 0) return options;
  if (dailyMinutes >= 10) return [Math.max(5, Math.round(dailyMinutes / 2 / 5) * 5)];
  return [];
}

/**
 * Time won back, per the honest definition: for each day since installing, how
 * far the chosen apps stayed below their pre-install daily average. A day above
 * the baseline counts as zero, not as a loss — this is a progress measure, not
 * a penalty.
 */
export function timeBack(
  baselineDailyMinutes: number,
  days: DayUsage[],
  packages: ReadonlySet<string>,
): { totalMinutes: number; perDayMinutes: number; days: number } {
  const used = days.filter((d) => d.total > 0);
  if (baselineDailyMinutes <= 0 || used.length === 0) {
    return { totalMinutes: 0, perDayMinutes: 0, days: used.length };
  }
  const totalMinutes = used.reduce(
    (acc, d) => acc + Math.max(0, baselineDailyMinutes - sumPackages(d, packages)),
    0,
  );
  return {
    totalMinutes,
    perDayMinutes: Math.round(totalMinutes / used.length),
    days: used.length,
  };
}

/** How often a day this app was opened, over the days that were measured. Null when none was. */
export function averageOpens(days: DayUsage[], packageName: string): number | null {
  const measured = days.filter((d) => d.total > 0 && d.opens);
  if (measured.length === 0) return null;
  return Math.round(measured.reduce((sum, d) => sum + (d.opens?.[packageName] ?? 0), 0) / measured.length);
}
