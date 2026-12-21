import { tr } from '@/i18n';

import { formatBudgetLabel, formatDuration } from './format';
import { sumPackages, type DayUsage } from './usage';

/**
 * The numbers on Today (Geoff, 2026-09-27; 2026-10-13: no more comparisons
 * with everyday things, "rommelig"). Today's minutes; two counters (opened,
 * let go); this week's time won back; and the goal as one sentence that says
 * it is about using less than before — no limit meter. Pure, so every figure
 * is unit-tested; the screen only draws it.
 */

export type TodaySummary = {
  /**
   * What the minutes are about: the chosen apps, or the whole phone while the
   * chosen apps have (almost) nothing yet — no apps chosen, or the ones that
   * take the time not among them — so the block never sits empty.
   */
  scope: 'apps' | 'phone';
  /** Minutes today in the chosen apps (or on the whole phone, see scope). */
  minutes: number;
  /** Times a chosen app was opened today. */
  opens: number;
  /** Times the user closed the app at a pause today. */
  letGo: number;
  /** "This week you won back 2h 10m.", or null. */
  wonBack: string | null;
  /** "Your goal: under 2 hours a day, 30 min less than your usual 2h 30m", or null. */
  goal: { text: string; today: string; over: boolean } | null;
};

export function buildTodaySummary(params: {
  today: DayUsage;
  /** The apps the user chose: every number here is about these. */
  chosen: ReadonlySet<string>;
  /** The ones of those with a limit, which the goal is about. Defaults to all of them. */
  limited?: ReadonlySet<string>;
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
    opens,
    letGo: params.pauses.letGo,
    wonBack: wonBackLine(params.wonBackWeek),
    // The goal is about the chosen apps, whatever the block above shows.
    goal: goalLine(sumPackages(params.today, params.limited ?? params.chosen), params.budgetMin, params.beforeDaily),
  };
}

/** The week's time won back, in one sentence; null when there is none yet. */
export function wonBackLine(minutes: number | null): string | null {
  if (minutes === null || minutes < 10) return null;
  return tr('This week you won back {time}.', { time: formatDuration(minutes) });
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
