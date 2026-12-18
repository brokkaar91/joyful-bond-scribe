import { usesImperial } from '@/i18n';

import { inTimeWindow } from './day';
import { bandFor, type TimeBand } from './week';

/**
 * The Doomscroll limit (docs/DECISIONS.md, 2026-09-25). A long, unbroken
 * stretch in one chosen app gets a pause in the middle of it, one loop of the 8
 * longer each time, with one question: do you feel better than when you
 * started? Late in the evening it comes sooner. It never blocks: every pause
 * has "5 more minutes".
 *
 * Everything here is pure; src/services/doomscroll.ts does the scheduling.
 */

export type DoomscrollSettings = {
  /** Unbroken minutes in one chosen app before the first pause. */
  afterMin: number;
  /** The same, late in the evening. */
  nightAfterMin: number;
  /** The evening window (local hours). */
  nightFrom: number;
  nightTo: number;
  /** Minutes between later pauses, after "5 more minutes". */
  repeatMin: number;
  /** Dim the screen slowly after the first pause (Premium). */
  dim: boolean;
};

export const DEFAULT_DOOMSCROLL: DoomscrollSettings = {
  afterMin: 15,
  nightAfterMin: 10,
  nightFrom: 23,
  nightTo: 6,
  repeatMin: 5,
  dim: true,
};

/** The choices on the settings screen (Premium can pick; free has the defaults). */
export const AFTER_CHOICES = [10, 15, 20, 30] as const;
export const NIGHT_AFTER_CHOICES = [5, 10] as const;

/** The 8 runs once per loop: 8, 16, then 24 seconds. */
export const MAX_LOOPS = 3;

/** How long the dimming takes to reach its darkest, and how dark that is. */
export const DIM_RAMP_MS = 5 * 60_000;

export type Mood = 'better' | 'same' | 'worse';

/**
 * What applies: free has the defaults and no dimming; Premium its own
 * choices. Nonsense values fall back to the defaults.
 */
export function effectiveSettings(saved: Partial<DoomscrollSettings> | null, entitled: boolean): DoomscrollSettings {
  if (!entitled) return { ...DEFAULT_DOOMSCROLL, dim: false };
  const s = { ...DEFAULT_DOOMSCROLL, ...(saved ?? {}) };
  const minutes = (v: number, d: number) => (Number.isFinite(v) && v >= 1 && v <= 240 ? v : d);
  return {
    ...s,
    afterMin: minutes(s.afterMin, DEFAULT_DOOMSCROLL.afterMin),
    // Late in the evening it is 5 or 10 (Geoff, 2026-12-18); an older 8 or 15 becomes the default.
    nightAfterMin: (NIGHT_AFTER_CHOICES as readonly number[]).includes(s.nightAfterMin) ? s.nightAfterMin : DEFAULT_DOOMSCROLL.nightAfterMin,
    repeatMin: minutes(s.repeatMin, DEFAULT_DOOMSCROLL.repeatMin),
  };
}

export function isLate(now: Date, s: DoomscrollSettings): boolean {
  return inTimeWindow(now, s.nightFrom, s.nightTo);
}

/** The Scroll limit that applies right now: the evening one in the evening. */
export function scrollLimitNow(now: Date, s: DoomscrollSettings): number {
  return isLate(now, s) ? s.nightAfterMin : s.afterMin;
}

/**
 * The "Open for …" choices on the pause, never longer than the Scroll limit
 * (Geoff, 2026-12-18: a limit goes before a pause). With a 10-minute limit,
 * as in the evening, that is 5 and 10; with 5, only 5. `capMin` null: no
 * Scroll limit, every choice stays.
 */
export function openChoices(base: readonly number[], capMin: number | null): number[] {
  if (capMin === null || capMin <= 0) return [...base];
  const kept = base.filter((m) => m <= capMin);
  return kept.length > 0 ? kept : [Math.min(...base)];
}

/** When the first pause is due for a stretch that began at `startedAt`. */
export function firstCheckAt(startedAt: Date, s: DoomscrollSettings): Date {
  const minutes = isLate(startedAt, s) ? s.nightAfterMin : s.afterMin;
  const due = new Date(startedAt.getTime() + minutes * 60_000);
  // Started in the day and still scrolling once the evening begins: the
  // evening limit counts from the start of the evening.
  if (!isLate(startedAt, s)) {
    const evening = new Date(startedAt);
    evening.setHours(s.nightFrom, 0, 0, 0);
    if (evening > startedAt && evening < due) {
      const soonest = new Date(evening.getTime() + s.nightAfterMin * 60_000);
      return soonest < due ? soonest : due;
    }
  }
  return due;
}

/** After "5 more minutes": the next pause. */
export function nextCheckAt(now: Date, s: DoomscrollSettings): Date {
  return new Date(now.getTime() + s.repeatMin * 60_000);
}

/**
 * Scrolling, not watching. With the scroll meter on (the accessibility
 * service), the stretch is sampled every few minutes: only unbroken minutes in
 * which the thumb kept moving count. A long video or a podcast barely moves it,
 * so it never gets a doomscroll pause. Without the meter, time in the app is
 * all there is, and every minute counts.
 */
export const SAMPLE_MIN = 3;

/**
 * Meters per minute that count as scrolling: about one Short or Reel a minute
 * (one screen height, some 15 cm), or a little feed.
 */
export const SCROLL_M_PER_MIN = 0.1;

export function isScrolling(meters: number, minutes: number): boolean {
  return meters >= SCROLL_M_PER_MIN * Math.max(minutes, 1);
}

export type ScrollRun = {
  /** When the current unbroken scrolling began, or null while the thumb rests. */
  since: number | null;
  /** The scroll meter at `since`, for "your thumb scrolled … in this stretch". */
  sinceMeters: number;
  /** After "5 more minutes": the next pause counts from here, with the repeat limit. */
  moreAt: number | null;
  /** The last sample. */
  sampleAt: number;
  sampleMeters: number;
};

/** A stretch that just began counts as scrolling until a sample says otherwise. */
export function startRun(now: number, meters: number): ScrollRun {
  return { since: now, sinceMeters: meters, moreAt: null, sampleAt: now, sampleMeters: meters };
}

/** "5 more minutes": the next, shorter limit counts from now. */
export function continueRun(run: ScrollRun, now: number, meters: number): ScrollRun {
  return { ...run, since: run.since ?? now, moreAt: now, sampleAt: now, sampleMeters: meters };
}

/** When the pause is due for this run, or null while not scrolling. */
export function dueAt(run: ScrollRun, s: DoomscrollSettings): number | null {
  if (run.since === null) return null;
  if (run.moreAt !== null) return nextCheckAt(new Date(run.moreAt), s).getTime();
  return firstCheckAt(new Date(run.since), s).getTime();
}

/**
 * When to look again: every SAMPLE_MIN minutes with the meter (sooner when the
 * pause is due before that), right at the limit without it.
 */
export function nextSampleAt(run: ScrollRun, now: number, s: DoomscrollSettings, measured: boolean): number {
  const due = dueAt(run, s);
  if (!measured) return due !== null && due > now ? due : now + SAMPLE_MIN * 60_000;
  const sample = now + SAMPLE_MIN * 60_000;
  return due !== null && due > now ? Math.min(due, sample) : sample;
}

/**
 * One sample. `meters` is the app's meter now, or null without the meter
 * (every minute then counts as scrolling). A quiet sample breaks the run; the
 * next scrolling starts a new one from the start of the sample it shows up in.
 */
export function sampleRun(
  run: ScrollRun,
  now: number,
  meters: number | null,
  s: DoomscrollSettings,
): { run: ScrollRun; due: boolean } {
  const minutes = (now - run.sampleAt) / 60_000;
  // The meter counts per day: after midnight it starts again from zero.
  const moved = meters === null ? 0 : meters >= run.sampleMeters ? meters - run.sampleMeters : meters;
  const scrolling = meters === null || isScrolling(moved, minutes);
  const current = meters ?? run.sampleMeters;
  const next: ScrollRun = scrolling
    ? {
        since: run.since ?? run.sampleAt,
        sinceMeters: run.since === null ? run.sampleMeters : run.sinceMeters,
        moreAt: run.moreAt,
        sampleAt: now,
        sampleMeters: current,
      }
    : { since: null, sinceMeters: current, moreAt: null, sampleAt: now, sampleMeters: current };
  const due = dueAt(next, s);
  // A minute early is close enough: alarms on Android are not to the second.
  return { run: next, due: due !== null && due <= now + 30_000 };
}

/** The 8 loops for the pause that is about to show, after `shown` earlier ones. */
export function loopsFor(shown: number): number {
  return Math.min(Math.max(shown, 0) + 1, MAX_LOOPS);
}

/** How dark the screen may get: a little darker late in the evening. */
export function dimLevel(now: Date, s: DoomscrollSettings): number {
  return isLate(now, s) ? 0.45 : 0.3;
}

export type DoomscrollSession = {
  startedAt: number;
  endedAt: number | null;
  pauses: number;
  outcome: 'stopped' | 'continued' | 'left' | null;
  mood: Mood | null;
  meters: number | null;
};

export type DoomscrollWeek = {
  /** Stretches that reached the limit. */
  count: number;
  longestMin: number;
  /** How many of them ended with "Stop scrolling". */
  stopped: number;
  /** The part of the day it happens most, when there is one. */
  peak: TimeBand | null;
  mood: { answered: number; better: number; same: number; worse: number };
};

/** One week of stretches, summed up for Insights and the weekly report. */
export function summarizeWeek(sessions: DoomscrollSession[], now = Date.now()): DoomscrollWeek {
  const bands = new Map<TimeBand, number>();
  let longest = 0;
  let stopped = 0;
  const mood = { answered: 0, better: 0, same: 0, worse: 0 };
  for (const s of sessions) {
    const minutes = ((s.endedAt ?? now) - s.startedAt) / 60_000;
    longest = Math.max(longest, minutes);
    if (s.outcome === 'stopped') stopped++;
    const band = bandFor(new Date(s.startedAt));
    bands.set(band, (bands.get(band) ?? 0) + 1);
    if (s.mood) {
      mood.answered++;
      mood[s.mood]++;
    }
  }
  let peak: TimeBand | null = null;
  let best = 0;
  for (const [band, n] of bands) {
    if (n > best) {
      best = n;
      peak = band;
    }
  }
  // One stretch is not a pattern.
  if (best < 2) peak = null;
  return { count: sessions.length, longestMin: Math.round(longest), stopped, peak, mood };
}

/** Meters in words: "85 m", or "1.2 km" from a kilometre. */
export function metersLabel(
  meters: number,
  decimal: (n: number, digits: number) => string,
  imperial: boolean = usesImperial(),
): string {
  // A no-break space, so the number and its unit stay on one line.
  if (imperial) {
    if (meters >= 1609.344) return `${decimal(meters / 1609.344, 1)}\u00A0mi`;
    return `${Math.round(meters * 3.28084)}\u00A0ft`;
  }
  if (meters >= 1000) return `${decimal(meters / 1000, 1)}\u00A0km`;
  return `${Math.round(meters)}\u00A0m`;
}
