/**
 * Which plan someone already has, and how a switch is done (Geoff, 2026-12-19).
 * Pure, so it is tested. Google Play product ids: the subscription
 * `turtle_premium` with base plans `yearly` and `monthly`, and the one-time
 * `turtle_lifetime`. RevenueCat reports a subscription either as
 * "turtle_premium" with a plan id, or as "turtle_premium:monthly".
 */

export const PREMIUM_SUBSCRIPTION = 'turtle_premium';
export const LIFETIME_PRODUCT = 'turtle_lifetime';

export type OwnedPlan = 'monthly' | 'yearly' | 'lifetime' | 'other';

type Owned = { active: boolean; kind: string; productId: string | null; planId?: string | null };

/** The plan behind an active entitlement, or null without one. */
export function ownedPlan(e: Owned): OwnedPlan | null {
  if (!e.active) return null;
  const [product, basePlan] = (e.productId ?? '').split(':');
  if (e.kind === 'lifetime' || product === LIFETIME_PRODUCT) return 'lifetime';
  const plan = e.planId ?? basePlan ?? null;
  if (product === PREMIUM_SUBSCRIPTION) return plan === 'monthly' ? 'monthly' : plan === 'yearly' ? 'yearly' : 'other';
  // A promotional grant, or anything RevenueCat names otherwise.
  return 'other';
}

/** A Google Play subscription the person can manage or cancel in the Play Store. */
export function hasPlaySubscription(owned: OwnedPlan | null): boolean {
  return owned === 'monthly' || owned === 'yearly';
}

/**
 * Monthly to yearly within turtle_premium replaces the running
 * subscription instead of adding a second one. The new plan starts at once and
 * the unused part of the month is credited (time proration).
 */
export function upgradeFrom(owned: OwnedPlan | null, target: string): { oldProductIdentifier: string } | null {
  return owned === 'monthly' && target === 'yearly' ? { oldProductIdentifier: PREMIUM_SUBSCRIPTION } : null;
}
