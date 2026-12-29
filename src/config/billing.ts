import { PROEF } from '@/config/trial';
import { language } from '@/i18n';

/**
 * Premium (docs/DECISIONS.md, 2026-09-24).
 *
 * Purchases go through RevenueCat on top of Google Play Billing. The products
 * live in Play Console; the ids below must match what is set up there and in
 * the RevenueCat dashboard. Nothing here is a secret: the RevenueCat Android
 * key is a public SDK key (goog_…), made to ship inside the app. It is set on
 * purpose in eas.json (EXPO_PUBLIC_REVENUECAT_ANDROID_KEY, every build profile),
 * so it is in git, and that is safe. The secret key (sk_…) never goes in the
 * app or the repo.
 */

/** Build-time switch (CLAUDE.md rule 9). Off = no paywall and everything unlocked. */
export const BILLING_ENABLED = true;

/** Public RevenueCat SDK key for Android, from eas.json (see above). The trial app never talks to it. */
export const REVENUECAT_ANDROID_KEY = PROEF ? '' : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '';

/**
 * Test builds only: unlock Premium without a purchase, so every screen can be
 * tried before the Play products exist. Never set this for a store build.
 */
export const PREMIUM_PREVIEW = process.env.EXPO_PUBLIC_PREMIUM_PREVIEW === '1';

/** The one entitlement in RevenueCat that every paid product unlocks. */
export const ENTITLEMENT_ID = 'premium';

/** The RevenueCat offering behind the paywall. */
export const OFFERING_DEFAULT = 'default';

/**
 * Lifetime is always for sale. Around launch it is a temporary offer: €59.99
 * instead of the regular €119.99 (Geoff, 2026-12-13). When the offer ends, set
 * this to false AND raise the turtle_lifetime price in Play Console.
 */
export const LIFETIME_OFFER = true;
export const LIFETIME_REGULAR = 119.99;
export const LIFETIME_OFFER_PRICE = 59.99;

/**
 * The last day of the launch offer, shown on the Premium screen. AN EXAMPLE, to
 * be chosen by Geoff before launch. On that day the price in Play Console really
 * has to go up, and it is never moved: a date that keeps shifting is misleading.
 */
export const LIFETIME_OFFER_ENDS = new Date(2027, 2, 31, 23, 59).getTime();

/**
 * The first month of a yearly plan is free (Geoff, 2026-12-22; it was a week).
 * Used where Google Play has not answered yet, and on Today's diamond. It must
 * match the free trial of the yearly offers in Play Console (docs/PREMIUM-SETUP.md).
 */
export const TRIAL_DAYS = 30;

export type PlanKind = 'yearly' | 'monthly' | 'lifetime';

/**
 * Shown when the store cannot be reached (no key, offline, a web preview). The
 * paywall always prefers the localized prices Google Play returns.
 */
/** The listed prices in euro, as numbers ("What Turtle Mode brings you" divides by them). */
export const PLAN_AMOUNTS: Record<PlanKind, number> = { yearly: 39.99, monthly: 6.99, lifetime: LIFETIME_OFFER ? LIFETIME_OFFER_PRICE : LIFETIME_REGULAR };

export const FALLBACK_PRICES: Record<PlanKind, { price: string; perMonth?: string }> = {
  yearly: {
    get price() { return euro(PLAN_AMOUNTS.yearly); },
    get perMonth() { return euro(3.33); },
  },
  monthly: {
    get price() { return euro(PLAN_AMOUNTS.monthly); },
  },
  lifetime: {
    get price() { return euro(PLAN_AMOUNTS.lifetime); },
  },
};

/** "€39.99", and "€39,99" in Dutch, the way Google Play writes it. */
export function euro(amount: number): string {
  const text = amount.toFixed(2);
  return `€${language() === 'nl' ? text.replace('.', ',') : text}`;
}

/** Where Google Play lets people manage or cancel a subscription. */
export const PLAY_SUBSCRIPTIONS_URL = 'https://play.google.com/store/account/subscriptions';
