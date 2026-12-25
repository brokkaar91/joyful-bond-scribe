import { sumPackages, type DayUsage } from './usage';

/**
 * The numbers of today (Geoff, 2026-09-27; 2026-10-13: no more comparisons with
 * everyday things, "rommelig"): the minutes, how often the apps were opened,
 * and how often the user let go. Pure, so every figure is unit-tested.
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
};

export function buildTodaySummary(params: { today: DayUsage; /** Every number here is about these apps. */ chosen: ReadonlySet<string>; letGo: number }): TodaySummary {
  const inApps = sumPackages(params.today, params.chosen);
  const scope = inApps < 10 && params.today.total >= 10 ? 'phone' : 'apps';
  let opens = 0;
  for (const pkg of params.chosen) opens += params.today.opens?.[pkg] ?? 0;
  return { scope, minutes: scope === 'phone' ? params.today.total : inApps, opens, letGo: params.letGo };
}
