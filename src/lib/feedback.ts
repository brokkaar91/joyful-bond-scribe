import { APP_DOWNLOAD_URL, WEBSITE } from '@/config/contact';
import { sitePath } from '@/i18n';

/**
 * When to ask for a Google Play review, and the link under what people share.
 * Pure, so the rules are tested.
 *
 * Google's rules for the in-app review: never ask "do you like the app?"
 * first, and never only send happy people to it. So there is no question in
 * front of it — it simply comes after a week of use, and rarely.
 */

/** At least this long between two review requests. */
export const REVIEW_GAP_MS = 180 * 24 * 60 * 60 * 1000;

/** The link under anything shared from the app: Google Play, else the website in the app's language. Empty while there is neither. */
export function shareUrl(play = APP_DOWNLOAD_URL, website = WEBSITE): string {
  return play || (website ? `${website}${sitePath('/')}?src=share` : '');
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
