import { PREMIUM_MODULES, type ModuleKey } from '@/config/features';
import { SCROLL_PACKAGES } from '@/data/apps';
import { tr } from '@/i18n';
import { ALL_APPS, type Plan } from './plan';

/**
 * What the free version includes, and what happens to the rest when Premium is
 * not (or no longer) active. Everything here is pure; the store and the
 * watcher only ask it questions.
 *
 * Free is one app of your choice, for good, with everything ScreenLimit does
 * for an app: its agreement, set times, "Quiet time", the lock and its full
 * week (Geoff, 2026-12-25). Websites are free too. Premium is all of that for
 * every app, nothing else. When Premium ends, that one app keeps its
 * agreement, and the others open without a shield.
 */

/** Apps with a pause on the free version. AI apps with Think first do not count. Texts say "one app": change them with it. */
export const FREE_APPS = 1;

/**
 * How long past its stored expiry a subscription that is set to renew is still
 * trusted while the store has not been asked again (offline, or the app only
 * running in the background). Google renews it on its side; the app hears
 * about that the next time it asks.
 */
export const RENEWING_GRACE_MS = 14 * 24 * 60 * 60 * 1000;

export type EntitlementKind = 'free' | 'trial' | 'subscription' | 'lifetime';

export type Entitlement = {
  active: boolean;
  kind: EntitlementKind;
  /** Null for lifetime and for free. */
  expiresAt: number | null;
  willRenew: boolean;
  productId: string | null;
  /** The Google Play base plan (monthly, yearly), when RevenueCat reports it apart. */
  planId?: string | null;
  /** When this was last confirmed by the store. */
  checkedAt: number;
  /** When it was bought (lifetime: the one purchase). Missing in entitlements saved before 2026-10-04. */
  purchasedAt?: number | null;
};

export const FREE_ENTITLEMENT: Entitlement = {
  active: false,
  kind: 'free',
  expiresAt: null,
  willRenew: false,
  productId: null,
  checkedAt: 0,
};

/** Features that sit behind the paywall, each with its own paywall headline. */
export type PremiumFeature =
  | 'apps'
  | 'browserAi'
  | 'lab'
  | 'circle';

export const PREMIUM_FEATURE_COPY: Record<PremiumFeature, string> = {
  get apps() {
    return tr('An agreement for every app that pulls you in');
  },
  get browserAi() {
    return tr('Think first on AI sites as well');
  },
  get lab() {
    return tr('Let the lab learn what works for you');
  },
  get circle() {
    return tr('Do it together with someone');
  },
};

/** The module a paywalled feature belongs to, if any. */
export const FEATURE_MODULE: Partial<Record<PremiumFeature, ModuleKey>> = {
  browserAi: 'browserAi',
  lab: 'lab',
  circle: 'circle',
};

/** True when this module is available at all without Premium. */
export function moduleAllowed(key: ModuleKey, entitled: boolean): boolean {
  return entitled || !PREMIUM_MODULES.includes(key);
}

/**
 * Whether a cached entitlement can still be trusted. One that renews may have
 * renewed on Google's side without the app knowing yet, so it gets a grace
 * period; one that was cancelled (or a trial that was) ends at its expiry.
 */
export function entitlementValid(e: Entitlement, now: number): boolean {
  if (!e.active) return false;
  if (e.kind === 'lifetime' || e.expiresAt === null) return true;
  return now < e.expiresAt + (e.willRenew ? RENEWING_GRACE_MS : 0);
}

type AppLike = { package: string; category: string; selected: boolean };

const KNOWN = Object.keys(SCROLL_PACKAGES);
/** The place in our own list of pull apps, which starts with the best-known one; unknown apps come last. */
const fame = (pkg: string) => (KNOWN.indexOf(pkg) + KNOWN.length + 1) % (KNOWN.length + 1);

/** The free app was switched off on purpose: none of the resting apps takes its place. */
export const NO_FREE_APP = '';

/**
 * The chosen apps that are actually paused. With Premium, all of them. Free,
 * every chosen AI app (Think first stays free) plus one other app: the one the
 * person picked (`freeApp`), or else the one used most before ScreenLimit. With
 * nothing measured (a new phone, or no usage access): the best-known one, so
 * Instagram before YouTube.
 */
export function activeApps(
  apps: AppLike[],
  entitled: boolean,
  usageBefore: Record<string, number> = {},
  freeApp: string | null = null,
): Set<string> {
  const chosen = apps.filter((a) => a.selected);
  if (entitled) return new Set(chosen.map((a) => a.package));
  const ai = chosen.filter((a) => a.category === 'ai');
  const other = chosen
    .filter((a) => a.category !== 'ai' && freeApp !== NO_FREE_APP)
    .sort(
      (a, b) =>
        Number(b.package === freeApp) - Number(a.package === freeApp) ||
        (usageBefore[b.package] ?? 0) - (usageBefore[a.package] ?? 0) ||
        fame(a.package) - fame(b.package) ||
        a.package.localeCompare(b.package),
    )
    .slice(0, FREE_APPS);
  return new Set([...ai, ...other].map((a) => a.package));
}

/** The chosen apps that wait for Premium, most used first: no pause now, and back by themselves with it. */
export function restingApps<T extends AppLike>(apps: T[], active: ReadonlySet<string>, usageBefore: Record<string, number> = {}): T[] {
  return apps
    .filter((a) => a.selected && !active.has(a.package))
    .sort((a, b) => (usageBefore[b.package] ?? 0) - (usageBefore[a.package] ?? 0));
}

/**
 * Another free app ("TikTok instead"): the set times that closed the old one
 * close the new one too. With no old one (it was switched off), every one does.
 * Only the ones that change come back. The old app stays in them, for when
 * Premium returns.
 */
export function followFreeApp(plans: Plan[], from: string | null, to: string): Plan[] {
  return plans
    .filter((p) => !p.packages.includes(ALL_APPS) && (from === null || p.packages.includes(from)) && !p.packages.includes(to))
    .map((p) => ({ ...p, packages: [...p.packages, to] }));
}
