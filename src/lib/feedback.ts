import { WEBSITE } from '@/config/contact';
import { language, tr, trCount } from '@/i18n';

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

/**
 * The link under anything shared from the app: the website in the app's
 * language, marked so the waitlist can tell sign-ups came from a share.
 */
export function shareUrl(): string {
  return `${WEBSITE}${language() === 'nl' ? '/nl/' : '/'}?src=share`;
}

/** After this many days of use, Google Play's review card is asked for once. */
export const REVIEW_AFTER_DAYS = 7;

/**
 * A week after starting, whatever the week was like: the card is asked for
 * once, on a quiet moment (opening Today), and then not again for six months.
 */
export function shouldRequestReviewAfterWeek(params: {
  startedAt: number | null;
  lastAskedAt: number | null;
  now: number;
}): boolean {
  const { startedAt, lastAskedAt, now } = params;
  if (!startedAt || startedAt > now) return false;
  if (lastAskedAt !== null && now - lastAskedAt < REVIEW_GAP_MS) return false;
  return now - startedAt >= REVIEW_AFTER_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * The text for "Share my result". Totals only: never which apps, never any
 * answers — someone else will read it.
 */
export function challengeShareText(result: ChallengeResult, over: boolean): string {
  const back = formatDuration(result.minutesBack);
  const days =
    result.daysMeasured > 0
      ? ' ' +
        trCount(
          result.daysMeasured,
          '{under} of {n} day under my usual screen time.',
          '{under} of {n} days under my usual screen time.',
          { under: result.daysUnder },
        )
      : '';
  const lead = over
    ? tr('I won back {time} this week with ScreenLimit.', { time: back })
    : tr('{time} won back so far in my 7-day ScreenLimit challenge.', { time: back });
  return `${lead}${days} ${shareUrl()}`;
}
