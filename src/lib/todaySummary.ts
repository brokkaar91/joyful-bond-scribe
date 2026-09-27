import { tr, trCount } from '@/i18n';

import { formatBudgetLabel, formatDuration } from './format';
import { sumPackages, type DayUsage } from './usage';

/**
 * The numbers on Today, in words anyone feels (Geoff, 2026-09-27: "the ring and
 * the stat tiles don't mean anything"; option I, "time in everyday things",
 * plus a limit meter). Today's minutes in the chosen apps, told as things the
 * same time could have been — a film, a walk, pages of a book — then the daily
 * limit as a meter with the minutes left, and one sentence about the pauses.
 * Pure, so every figure is unit-tested; the screen only draws it.
 */

/** The paces behind the comparisons, stated on screen next to each one. */
export const PACE = {
  /** An easy walking pace. */
  walkKmPerHour: 5,
  /** An easy reading pace: about 1.5 minutes a page. */
  minutesPerPage: 1.5,
  film: 90,
  episode: 40,
  nap: 20,
} as const;

export type EverydayThing = {
  icon: 'film' | 'tv' | 'moon' | 'walk' | 'book';
  title: string;
  detail: string;
};

export type LimitMeter = {
  /** "26m left of your 2-hour limit", "15m over your 2-hour limit". */
  text: string;
  /** 0..1 of the limit used, capped. */
  used: number;
  tone: 'ok' | 'warning' | 'over';
};

export type TodaySummary = {
  /** Minutes today in the chosen apps. */
  minutes: number;
  /** What those minutes are as long as; empty while there is hardly any. */
  things: EverydayThing[];
  limit: LimitMeter | null;
  pauses: string;
};

export function buildTodaySummary(params: {
  today: DayUsage;
  /** The apps the user chose: every number here is about these. */
  chosen: ReadonlySet<string>;
  budgetMin: number;
  pauses: { total: number; letGo: number };
}): TodaySummary {
  const minutes = sumPackages(params.today, params.chosen);
  return {
    minutes,
    things: everydayThings(minutes),
    limit: limitMeter(minutes, params.budgetMin),
    pauses: pauseSentence(params.pauses.total, params.pauses.letGo),
  };
}

/**
 * Up to three things that take about as long as `minutes`: one block of time
 * (a film, an episode or a nap, whichever fits), a walk and pages of a book.
 * Every count is rounded down, so the comparison never flatters or exaggerates.
 */
export function everydayThings(minutes: number): EverydayThing[] {
  if (minutes < 10) return [];
  const out: EverydayThing[] = [];

  if (minutes >= PACE.film) {
    const n = Math.floor(minutes / PACE.film);
    out.push({ icon: 'film', title: trCount(n, 'A whole film', '{n} whole films'), detail: tr('about 1 h 30 min each') });
  } else if (minutes >= PACE.episode) {
    const n = Math.floor(minutes / PACE.episode);
    out.push({ icon: 'tv', title: trCount(n, 'An episode of a series', '{n} episodes of a series'), detail: tr('about 40 min each') });
  } else if (minutes >= PACE.nap) {
    const n = Math.floor(minutes / PACE.nap);
    out.push({ icon: 'moon', title: trCount(n, 'A power nap', '{n} power naps'), detail: tr('20 min each') });
  }

  const km = Math.floor((minutes / 60) * PACE.walkKmPerHour);
  if (km >= 1) {
    out.push({ icon: 'walk', title: trCount(km, 'A 1 km walk', 'A {n} km walk'), detail: tr('at an easy pace') });
  }

  const pages = Math.floor(minutes / PACE.minutesPerPage);
  if (pages >= 5) {
    out.push({ icon: 'book', title: tr('{n} pages of a book', { n: pages }), detail: tr('at an easy reading pace') });
  }
  return out;
}

function limitMeter(usedMin: number, budgetMin: number): LimitMeter | null {
  if (budgetMin <= 0) return null;
  const limit = formatBudgetLabel(budgetMin);
  const used = Math.min(1, usedMin / budgetMin);
  if (usedMin > budgetMin) {
    return { text: tr('{over} over your limit of {limit}', { over: formatDuration(usedMin - budgetMin), limit }), used, tone: 'over' };
  }
  return {
    text: tr('{left} left of your limit of {limit}', { left: formatDuration(budgetMin - usedMin), limit }),
    used,
    // The same 80 % line the nudge uses.
    tone: usedMin >= budgetMin * 0.8 ? 'warning' : 'ok',
  };
}

/** One sentence, never a ratio to decode. */
export function pauseSentence(total: number, letGo: number): string {
  if (total === 0) return tr('No pauses yet today.');
  if (letGo === 0) {
    return trCount(total, 'One pause today. You opened the app anyway — fine.', '{n} pauses today. You opened the app each time — fine.');
  }
  return trCount(total, 'One pause today, and you closed the app.', '{n} pauses today. You closed the app {letGo}×.', {
    letGo,
  });
}
