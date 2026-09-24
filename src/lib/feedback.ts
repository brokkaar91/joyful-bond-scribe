import { formatDuration } from './format';
import type { ChallengeResult } from './challenge';

/**
 * When to ask for a Google Play review, and what a shared challenge result
 * says. Pure, so the rules are tested.
 *
 * Google's rules for the in-app review: never ask "do you like the app?"
 * first, and never only send happy people to it. So there is no question in
 * front of it — it simply comes after a week that went well, and rarely.
 */

/** At least this long between two review requests. */
export const REVIEW_GAP_MS = 180 * 24 * 60 * 60 * 1000;

export function shouldRequestReview(params: {
  result: ChallengeResult;
  lastAskedAt: number | null;
  now: number;
}): boolean {
  const { result, lastAskedAt, now } = params;
  if (lastAskedAt !== null && now - lastAskedAt < REVIEW_GAP_MS) return false;
  // A week that went well: real time won back on most measured days.
  return result.daysMeasured >= 5 && result.minutesBack >= 30 && result.daysUnder * 2 > result.daysMeasured;
}

export const SHARE_URL = 'https://getscreenlimit.com';

/**
 * The text for "Share my result". Totals only: never which apps, never any
 * answers — someone else will read it.
 */
export function challengeShareText(result: ChallengeResult, over: boolean): string {
  const back = formatDuration(result.minutesBack);
  const days =
    result.daysMeasured > 0
      ? ` ${result.daysUnder} of ${result.daysMeasured} days under my usual screen time.`
      : '';
  const lead = over
    ? `I won back ${back} this week with ScreenLimit.`
    : `${back} won back so far in my 7-day ScreenLimit challenge.`;
  return `${lead}${days} ${SHARE_URL}`;
}
