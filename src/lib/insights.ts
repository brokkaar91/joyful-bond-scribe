import { tr } from '@/i18n';

import type { TimeBand } from './week';

/**
 * Insights (A5): the week's story, from real numbers only — Android's usage
 * log for minutes, and ScreenLimit's own pause records for urges. Pure, so
 * every figure the screen shows is unit-tested.
 */

/** Minutes won back each day against the "before" daily average; never negative. */
export function savedByDay(dayMinutes: number[], beforeDaily: number): number[] {
  if (beforeDaily <= 0) return dayMinutes.map(() => 0);
  return dayMinutes.map((m) => Math.max(0, Math.round(beforeDaily - m)));
}

/** How many of the days stayed under the "before" average. */
export function daysUnder(dayMinutes: number[], beforeDaily: number): number {
  if (beforeDaily <= 0) return 0;
  return dayMinutes.filter((m) => m < beforeDaily).length;
}

type PauseRow = { package: string; outcome: string | null; alternative: string | null };

/**
 * Urges resisted: of the times a pause or block screen was answered, how often
 * the user did not open the app. Unanswered and hard-blocked ones don't count.
 */
export function resistRate(rows: PauseRow[]): { resisted: number; total: number; pct: number } {
  const answered = rows.filter((r) => r.outcome !== null && r.outcome !== 'blocked');
  const resisted = answered.filter((r) => r.outcome === 'let-go' || r.outcome === 'alternative').length;
  const total = answered.length;
  return { resisted, total, pct: total === 0 ? 0 : Math.round((resisted / total) * 100) };
}

/** Think first: of the AI opens, how often the user gave their own mind a go first. */
export function thinkFirstRate(rows: PauseRow[], isAi: (pkg: string) => boolean): { thought: number; total: number } {
  const ai = rows.filter((r) => r.outcome !== null && isAi(r.package));
  return { thought: ai.filter((r) => r.alternative === 'thought-first').length, total: ai.length };
}

/** One suggestion for next week, from when the pull was strongest. */
export function tipFor(band: TimeBand | null): { text: string; action: string } | null {
  switch (band) {
    case 'late':
      return {
        text: tr('Most of your urges come late at night. A Bedtime block could take them off your plate.'),
        action: tr('Set up Bedtime'),
      };
    case 'evening':
      return {
        text: tr('Evenings pull hardest. A soft block from 18:00 on weekdays might help.'),
        action: tr('Add an evening block'),
      };
    case 'midday':
      return {
        text: tr('The pull peaks around midday. A short focus block over lunch is worth a try.'),
        action: tr('Add a midday block'),
      };
    case 'morning':
      return {
        text: tr('Mornings pull hardest. Try keeping the first hour after waking free.'),
        action: tr('Add a morning block'),
      };
    default:
      return null;
  }
}
