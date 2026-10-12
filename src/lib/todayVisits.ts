import { SAME_VISIT_GAP_MS, type Interval } from './usage';

/**
 * The "Today on Instagram" card on the pause (Geoff, 2026-10-12: PM1 with the
 * time lost and the times opened): every visit to one app today, laid out on a
 * small timeline of the day. Pure, so it is tested without React Native.
 */

/** One visit: when it began and how long it lasted. */
export type Visit = { at: number; minutes: number };

/**
 * Every visit to `pkg`, oldest first. A visit is one or more intervals of the
 * app with no other app in between and gaps under SAME_VISIT_GAP_MS, the same
 * rule countOpens uses, so the bars and the "opened" number agree.
 */
export function visitsFor(intervals: Interval[], pkg: string): (Visit & { end: number })[] {
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const out: { at: number; end: number; ms: number }[] = [];
  let lastPkg: string | null = null;
  let lastEnd = 0;
  for (const iv of sorted) {
    const sameVisit = iv.pkg === lastPkg && iv.start - lastEnd < SAME_VISIT_GAP_MS;
    if (iv.pkg === pkg) {
      const current = out[out.length - 1];
      if (sameVisit && current) {
        current.ms += iv.end - iv.start;
        current.end = Math.max(current.end, iv.end);
      } else {
        out.push({ at: iv.start, end: iv.end, ms: iv.end - iv.start });
      }
    }
    lastEnd = sameVisit ? Math.max(lastEnd, iv.end) : iv.end;
    lastPkg = iv.pkg;
  }
  return out.map((v) => ({ at: v.at, end: v.end, minutes: Math.round(v.ms / 60_000) }));
}

/**
 * The visits before this one. The open the pause stands in front of is still
 * running (or ended a moment ago, when the pause came up), so it is the "now"
 * on the timeline, not a bar.
 */
export function earlierVisits(visits: (Visit & { end: number })[], now: number): Visit[] {
  return visits.filter((v) => v.end < now - SAME_VISIT_GAP_MS).map(({ at, minutes }) => ({ at, minutes }));
}

export type DayAxis = { start: number; end: number; ticks: { at: number; label: string }[] };

/**
 * The day from 06:00 to midnight, or from earlier when the app was used in the
 * night, with a tick every six hours.
 */
export function dayAxis(visits: Visit[], dayStart: number): DayAxis {
  const HOUR = 3_600_000;
  const first = visits.length > 0 ? Math.min(...visits.map((v) => v.at)) : Infinity;
  const fromHour = Math.max(0, Math.min(6, Math.floor((first - dayStart) / HOUR)));
  const start = dayStart + fromHour * HOUR;
  const end = dayStart + 24 * HOUR;
  const ticks: { at: number; label: string }[] = [];
  for (let h = Math.ceil(fromHour / 6) * 6; h <= 24; h += 6) {
    ticks.push({ at: (h * HOUR - fromHour * HOUR) / (end - start), label: `${String(h).padStart(2, '0')}:00` });
  }
  return { start, end, ticks };
}

export type Bar = { x: number; height: number; at: number; minutes: number; label: boolean };

/**
 * Where each visit stands on the axis (x from 0 to 1) and how tall its bar is.
 * Only a few bars get a label: the longest ones that don't crowd each other
 * or the "now" mark.
 */
export function bars(visits: Visit[], axis: DayAxis, now: number, opts = { maxH: 36, minH: 6, labels: 2 }): Bar[] {
  const span = axis.end - axis.start;
  const longest = Math.max(1, ...visits.map((v) => v.minutes));
  const out: Bar[] = visits.map((v) => ({
    x: clamp01((v.at - axis.start) / span),
    height: Math.round(opts.minH + (opts.maxH - opts.minH) * (v.minutes / longest)),
    at: v.at,
    minutes: v.minutes,
    label: false,
  }));
  const nowX = nowPosition(axis, now);
  const chosen: Bar[] = [];
  for (const bar of [...out].sort((a, b) => b.minutes - a.minutes)) {
    if (chosen.length >= opts.labels || bar.minutes < 1) break;
    const crowded = Math.abs(bar.x - nowX) < 0.14 || chosen.some((c) => Math.abs(c.x - bar.x) < 0.26);
    if (!crowded) {
      bar.label = true;
      chosen.push(bar);
    }
  }
  return out;
}

export function nowPosition(axis: DayAxis, now: number): number {
  return clamp01((now - axis.start) / (axis.end - axis.start));
}

/** Minutes a visit lasts on average, from the visits before this one; null with none. */
export function minutesPerVisit(minutesToday: number, earlier: number): number | null {
  if (earlier < 1 || minutesToday < 1) return null;
  return Math.max(1, Math.round(minutesToday / earlier));
}

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}
