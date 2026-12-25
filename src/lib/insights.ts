import { tr } from '@/i18n';

import { formatHour } from './format';
import type { TimeBand } from './week';

/**
 * Insights (A5): the week's story, from real numbers only — Android's usage
 * log for minutes, and ScreenLimit's own pause records for urges. Pure, so
 * every figure the screen shows is unit-tested.
 */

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

/**
 * One suggestion for next week, from when the pull was strongest: a set time
 * that starts at `from`, or for the late hours the evening of the agreement
 * itself (null).
 */
export function tipFor(band: TimeBand | null): { text: string; action: string; from: number | null } | null {
  const planned = (text: string, from: number) => ({ text, action: tr('Close them from {time}', { time: formatHour(from) }), from });
  switch (band) {
    case 'late':
      return { text: tr('Your apps pull hardest late at night. Tap an app on Today and choose when it closes.'), action: tr('Go to Today'), from: null };
    case 'evening':
      return planned(tr('Your apps pull hardest in the evening. Close them for two hours, and the evening is yours.'), 19);
    case 'midday':
      return planned(tr('Your apps pull hardest around midday. Close them for a while then, and you really get your break.'), 12);
    case 'morning':
      return planned(tr('Your apps pull hardest in the morning. Close them right after you wake up, and the day starts calm.'), 7);
    default:
      return null;
  }
}
