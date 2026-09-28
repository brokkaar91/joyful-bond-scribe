import { tr, trCount } from '@/i18n';

import { formatBudgetLabel, formatDuration } from './format';
import { pickEveryday, seedOf, type EverydayThing as PickedThing } from './everyday';
import { sumPackages, type DayUsage } from './usage';

/**
 * The numbers on Today, in words anyone feels (Geoff, 2026-09-27). Competitors
 * put today's screen time first, then one number about behaviour (Opal's
 * pickups, one sec's attempts) and "time saved"; nobody tells the time as the
 * everyday things it could have been, which is ScreenLimit's own angle. So:
 * today's minutes as a film, a walk, pages of a book; two counters (opened,
 * let go); this week's time won back, as everyday things too; and the goal as
 * one sentence that says it is about using less than before — no limit meter.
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

export type TodaySummary = {
  /**
   * What the minutes are about: the chosen apps, or the whole phone while the
   * chosen apps have (almost) nothing yet — no apps chosen, or the ones that
   * take the time not among them — so the block never sits empty.
   */
  scope: 'apps' | 'phone';
  /** Minutes today in the chosen apps (or on the whole phone, see scope). */
  minutes: number;
  /** What those minutes are as long as; empty while there is hardly any. */
  things: PickedThing[];
  /** Times a chosen app was opened today. */
  opens: number;
  /** Times the user closed the app at a pause today. */
  letGo: number;
  /** "This week you won back 2h 10m: about a film and a 10 km walk", or null. */
  wonBack: string | null;
  /** "Your goal: under 2 hours a day, 30 min less than your usual 2h 30m", or null. */
  goal: { text: string; today: string; over: boolean } | null;
};

export function buildTodaySummary(params: {
  today: DayUsage;
  /** The apps the user chose: every number here is about these. */
  chosen: ReadonlySet<string>;
  budgetMin: number;
  /** Minutes a day in the chosen apps in the week before ScreenLimit, 0 if unknown. */
  beforeDaily: number;
  /** Minutes won back over the complete days of the last week, null before the first one. */
  wonBackWeek: number | null;
  pauses: { total: number; letGo: number };
}): TodaySummary {
  const inApps = sumPackages(params.today, params.chosen);
  const scope = inApps < 10 && params.today.total >= 10 ? 'phone' : 'apps';
  const minutes = scope === 'phone' ? params.today.total : inApps;
  let opens = 0;
  for (const pkg of params.chosen) opens += params.today.opens?.[pkg] ?? 0;
  return {
    scope,
    minutes,
    // A different pick each day, from the whole catalogue (src/lib/everyday.ts).
    things: pickEveryday(minutes, seedOf(params.today.key), 3),
    opens,
    letGo: params.pauses.letGo,
    wonBack: wonBackLine(params.wonBackWeek),
    // The goal is about the chosen apps, whatever the block above shows.
    goal: goalLine(inApps, params.budgetMin, params.beforeDaily),
  };
}

/**
 * The week's time won back as one everyday thing (a week's worth of walking,
 * 36 km, reads as an exaggeration even when it is right); null when there is
 * none yet.
 */
export function wonBackLine(minutes: number | null): string | null {
  if (minutes === null || minutes < 10) return null;
  const time = formatDuration(minutes);
  const thing = everydayThings(minutes)[0];
  if (!thing) return tr('This week you won back {time}.', { time });
  return tr('This week you won back {time}: about {thing}.', { time, thing: thing.title.toLowerCase() });
}

/**
 * The daily budget as what it is: a goal of using less than before. One
 * sentence, and today's standing in a few words instead of a meter.
 */
function goalLine(usedMin: number, budgetMin: number, beforeDaily: number): TodaySummary['goal'] {
  if (budgetMin <= 0) return null;
  const goal = formatBudgetLabel(budgetMin);
  const less = Math.round(beforeDaily - budgetMin);
  const text =
    beforeDaily > 0 && less >= 5
      ? tr('Your goal: under {goal} a day, {less} less than your usual {usual}.', {
          goal,
          less: formatDuration(less),
          usual: formatDuration(beforeDaily),
        })
      : tr('Your goal: under {goal} a day.', { goal });
  // At the goal counts as past it, as budgetStatus does for the greeting.
  const over = usedMin >= budgetMin;
  const today = over
    ? tr('Past it today. Tomorrow is new.')
    : tr('{left} to go today.', { left: formatDuration(budgetMin - usedMin) });
  return { text, today, over };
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
