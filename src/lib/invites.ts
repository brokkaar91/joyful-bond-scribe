/**
 * Invite friends for Premium (Geoff, 2026-10-03: design L3). 3 friends give a
 * month, 5 a year, 10 Premium for life. A friend counts once they installed
 * from your link, set ScreenLimit up and used it on 3 days; they never pay.
 * The counting and the rewards happen on the website's server
 * (website/server/invites.js); this is what the app decides itself.
 */

export type InviteReward = 'month' | 'year' | 'life';

export const INVITE_TIERS: { friends: number; reward: InviteReward }[] = [
  { friends: 3, reward: 'month' },
  { friends: 5, reward: 'year' },
  { friends: 10, reward: 'life' },
];

/** The most friends that still earn something; the dots on the invite screen. */
export const INVITE_MAX = INVITE_TIERS[INVITE_TIERS.length - 1]!.friends;

/** Days a friend must use ScreenLimit before they count. */
export const INVITE_ACTIVE_DAYS = 3;

export type TierState = 'done' | 'next' | 'later';

/** Unlocked, the one being worked towards, or one after that. */
export function tierState(friends: number, count: number): TierState {
  if (count >= friends) return 'done';
  const next = INVITE_TIERS.find((t) => count < t.friends);
  return next?.friends === friends ? 'next' : 'later';
}

/** The next reward and how many friends it still needs, or null when all are unlocked. */
export function nextTier(count: number): { friends: number; reward: InviteReward; toGo: number } | null {
  const t = INVITE_TIERS.find((x) => count < x.friends);
  return t ? { ...t, toGo: t.friends - count } : null;
}

const CODE = /^[A-Za-z0-9_-]{22}$/;

/** The invite code in Google Play's install referrer ("ref=<code>"), or null. */
export function codeFromReferrer(referrer: string | null | undefined): string | null {
  if (!referrer) return null;
  for (const part of referrer.split('&')) {
    const [key, value] = part.split('=');
    if (key === 'ref' && value && CODE.test(decodeURIComponent(value))) return decodeURIComponent(value);
  }
  return null;
}

/** Only an anonymous RevenueCat id can invite or be invited (it is what the server checks). */
export function isAnonymousAppUser(id: string | null | undefined): boolean {
  return !!id && /^\$RCAnonymousID:[0-9a-f]{32}$/.test(id);
}

/** Add today to the days ScreenLimit was used; only the last few are kept. */
export function withActiveDay(days: readonly string[], today: string): string[] {
  if (days.includes(today)) return [...days];
  return [...days, today].slice(-INVITE_ACTIVE_DAYS);
}

/** True when an invited friend has done enough to count for whoever invited them. */
export function readyToCount(state: { invitedBy: string | null; counted: boolean; setUp: boolean; activeDays: readonly string[] }): boolean {
  return !!state.invitedBy && !state.counted && state.setUp && state.activeDays.length >= INVITE_ACTIVE_DAYS;
}
