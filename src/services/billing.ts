import { Platform } from 'react-native';
import Purchases, {
  INTRO_ELIGIBILITY_STATUS,
  PACKAGE_TYPE,
  PERIOD_UNIT,
  STORE_REPLACEMENT_MODE,
  type StoreProductChangeInfo,
  type CustomerInfo,
  type PurchasesPackage,
} from 'react-native-purchases';

import {
  BILLING_ENABLED,
  ENTITLEMENT_ID,
  FALLBACK_PRICES,
  LIFETIME_OFFER,
  LIFETIME_OFFER_PRICE,
  LIFETIME_REGULAR,
  euro,
  OFFERING_DEFAULT,
  OFFERING_STUDENT,
  REVENUECAT_ANDROID_KEY,
  REVENUECAT_IOS_KEY,
  type PlanKind,
  TRIAL_DAYS,
} from '@/config/billing';
import { IPHONE } from '@/config/phone';
import { tr } from '@/i18n';
import { purchaseFailure, type PurchaseFailure, type RestoreOutcome } from '@/lib/billingErrors';
import { upgradeFrom, type OwnedPlan } from '@/lib/billingPlans';
import { FREE_ENTITLEMENT, type Entitlement } from '@/lib/premium';

/**
 * The only code that talks to the store (RevenueCat on top of Google Play
 * Billing). Purchases are the one network traffic besides the circle
 * (CLAUDE.md rule 1): RevenueCat gets an anonymous id and what was bought —
 * never usage data. Device identifiers are not collected.
 */

export type Plan = {
  kind: PlanKind;
  price: string;
  perMonth: string | null;
  /** Lifetime during the launch offer: the regular price it goes back to. */
  laterPrice: string | null;
  /** Days free before the first payment, when this person is eligible. */
  trialDays: number | null;
  /** Null when the store is not reachable; the paywall then shows fallback prices. */
  pkg: PurchasesPackage | null;
};

export type PurchaseOutcome = { ok: true; entitlement: Entitlement } | PurchaseFailure;

let configured = false;

/** RevenueCat's public key for the shop of this phone. */
const STORE_KEY = Platform.select({ android: REVENUECAT_ANDROID_KEY, ios: REVENUECAT_IOS_KEY, default: '' });

/** True when purchases can work in this build and on this platform. */
export function billingAvailable(): boolean {
  return BILLING_ENABLED && STORE_KEY.length > 0;
}

/** Start the SDK once, and hear about renewals, expiries and refunds. */
export function configureBilling(onChange: (e: Entitlement) => void): void {
  if (!billingAvailable() || configured) return;
  Purchases.configure({
    apiKey: STORE_KEY,
    automaticDeviceIdentifierCollectionEnabled: false,
    diagnosticsEnabled: false,
  });
  configured = true;
  Purchases.addCustomerInfoUpdateListener((info) => onChange(toEntitlement(info)));
}

export function toEntitlement(info: CustomerInfo, now = Date.now()): Entitlement {
  const e = info.entitlements.active[ENTITLEMENT_ID];
  if (!e) return { ...FREE_ENTITLEMENT, checkedAt: now };
  const expiresAt = e.expirationDateMillis ?? null;
  return {
    active: true,
    kind: expiresAt === null ? 'lifetime' : e.periodType === 'TRIAL' ? 'trial' : 'subscription',
    expiresAt,
    willRenew: e.willRenew,
    productId: e.productIdentifier,
    planId: e.productPlanIdentifier ?? null,
    checkedAt: now,
    purchasedAt: e.originalPurchaseDateMillis ?? null,
  };
}

/** The current entitlement, or null when the store cannot be reached. */
export async function fetchEntitlement(): Promise<Entitlement | null> {
  if (!configured) return null;
  try {
    return toEntitlement(await Purchases.getCustomerInfo());
  } catch {
    return null;
  }
}

function trialDays(pkg: PurchasesPackage, canHaveIt: ReadonlySet<string>): number | null {
  if (IPHONE) {
    const intro = pkg.product.introPrice;
    if (!intro || intro.price > 0 || !canHaveIt.has(pkg.product.identifier)) return null;
    return inDays(intro.periodUnit, intro.periodNumberOfUnits * intro.cycles);
  }
  const free = pkg.product.defaultOption?.freePhase;
  if (!free) return null;
  const { unit, value } = free.billingPeriod;
  return inDays(unit, value);
}

function inDays(unit: string, value: number): number | null {
  const days =
    unit === PERIOD_UNIT.DAY ? value : unit === PERIOD_UNIT.WEEK ? value * 7 : unit === PERIOD_UNIT.MONTH ? value * 30 : null;
  return days && days > 0 ? days : null;
}

/** Google leaves the free month out for someone who had it; Apple names it for everyone and has to be asked. */
async function canHaveTrial(packages: PurchasesPackage[]): Promise<ReadonlySet<string>> {
  if (!IPHONE) return new Set();
  const answer = await Purchases.checkTrialOrIntroductoryPriceEligibility(packages.map((p) => p.product.identifier));
  return new Set(Object.keys(answer).filter((id) => answer[id]?.status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE));
}

function kindOf(pkg: PurchasesPackage, student: boolean): PlanKind | null {
  if (student) return pkg.packageType === PACKAGE_TYPE.ANNUAL ? 'student' : null;
  if (pkg.packageType === PACKAGE_TYPE.ANNUAL) return 'yearly';
  if (pkg.packageType === PACKAGE_TYPE.MONTHLY) return 'monthly';
  if (pkg.packageType === PACKAGE_TYPE.LIFETIME) return 'lifetime';
  return null;
}

/**
 * The regular lifetime price in the buyer's own currency, shown next to the
 * launch offer: the store price scaled up the same way, ending in .99.
 */
export function laterPrice(price: number, currency: string): string | null {
  if (!(price > 0)) return null;
  const amount = Math.max(1, Math.round((price * LIFETIME_REGULAR) / LIFETIME_OFFER_PRICE)) - 0.01;
  if (currency === 'EUR') return euro(amount);
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
  } catch {
    return null;
  }
}

/** What is on sale for the default or the student paywall, in paywall order. */
export function fallbackPlans(student: boolean): Plan[] {
  const kinds: PlanKind[] = student
    ? ['student']
    : ['yearly', 'monthly', 'lifetime'];
  return kinds.map((kind) => ({
    kind,
    price: FALLBACK_PRICES[kind].price,
    perMonth: FALLBACK_PRICES[kind].perMonth ?? null,
    laterPrice: kind === 'lifetime' && LIFETIME_OFFER ? euro(LIFETIME_REGULAR) : null,
    trialDays: kind === 'yearly' || kind === 'student' ? TRIAL_DAYS : null,
    pkg: null,
  }));
}

export async function fetchPlans(student: boolean): Promise<Plan[] | null> {
  if (!configured) return null;
  try {
    const offerings = await Purchases.getOfferings();
    const offering = offerings.all[student ? OFFERING_STUDENT : OFFERING_DEFAULT] ?? (student ? null : offerings.current);
    if (!offering) return null;
    const canHaveIt = await canHaveTrial(offering.availablePackages);
    const order: PlanKind[] = ['yearly', 'monthly', 'lifetime', 'student'];
    return offering.availablePackages
      .map((pkg): Plan | null => {
        const kind = kindOf(pkg, student);
        if (!kind) return null;
        return {
          kind,
          price: pkg.product.priceString,
          perMonth: kind === 'yearly' || kind === 'student' ? pkg.product.pricePerMonthString : null,
          laterPrice: kind === 'lifetime' && LIFETIME_OFFER ? laterPrice(pkg.product.price, pkg.product.currencyCode) : null,
          trialDays: trialDays(pkg, canHaveIt),
          pkg,
        };
      })
      .filter((p): p is Plan => p !== null)
      .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  } catch {
    return null;
  }
}

/**
 * Buy a plan. `owned` is the plan the person already has: monthly to yearly
 * replaces that subscription (Google Play product change with time proration),
 * so there is never a second subscription next to the first.
 */
export async function purchase(plan: Plan, owned: OwnedPlan | null = null): Promise<PurchaseOutcome> {
  if (!plan.pkg) return { ok: false, cancelled: false, pending: false, restore: false, message: tr('Purchases are not available in this version.') };
  try {
    const from = upgradeFrom(owned, plan.kind);
    const change: StoreProductChangeInfo | null = from
      ? { oldProductIdentifier: from.oldProductIdentifier, replacementMode: STORE_REPLACEMENT_MODE.WITH_TIME_PRORATION }
      : null;
    const { customerInfo } = await Purchases.purchasePackage(plan.pkg, null, change);
    const entitlement = toEntitlement(customerInfo);
    if (!entitlement.active) {
      return { ok: false, cancelled: false, pending: false, restore: true, message: tr('The purchase went through, but Premium is not active yet. Try Restore.') };
    }
    return { ok: true, entitlement };
  } catch (e: unknown) {
    // Cancelled: quiet. Pending: Premium arrives later through the CustomerInfo
    // listener set up in configureBilling. Already owned: offer Restore.
    return purchaseFailure(e as { code?: string; userCancelled?: boolean | null });
  }
}

/**
 * Bring back a purchase made before, on this phone or another one: restored,
 * nothing found, or Google Play could not be reached.
 */
export async function restore(): Promise<RestoreOutcome<Entitlement>> {
  if (!configured) return { kind: 'unavailable' };
  try {
    const entitlement = toEntitlement(await Purchases.restorePurchases());
    return entitlement.active ? { kind: 'restored', entitlement } : { kind: 'none' };
  } catch {
    return { kind: 'error' };
  }
}
