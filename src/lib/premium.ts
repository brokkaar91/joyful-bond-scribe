import { MODULE_META, type ModuleKey } from '@/config/features';
import type { DeepPauseSchedule } from './deepPause';
import type { HardBlockRule } from './hardBlock';
import { tr } from '@/i18n';

/**
 * What the free version includes, and what happens to the rest when Premium is
 * not (or no longer) active. Everything here is pure; the store and the
 * watcher only ask it questions.
 *
 * Free is one app of your choice, for good, with every function ScreenLimit
 * has for an app: its pause, limits, blocks, Focus, the lock and its full week
 * (Geoff, 2026-12-25). Premium is all of that for every app, and your own
 * websites, because a website is another app. When Premium ends, blocks close
 * that one app only, and the others open without a pause.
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
  | 'websites'
  | 'browserAi'
  | 'lab'
  | 'circle';

export const PREMIUM_FEATURE_COPY: Record<PremiumFeature, string> = {
  get apps() {
    return tr('Block every app that pulls you in');
  },
  get websites() {
    return tr('Block websites too');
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
  websites: 'websites',
  browserAi: 'browserAi',
  lab: 'lab',
  circle: 'circle',
};

/** True when this module is available at all without Premium. */
export function moduleAllowed(key: ModuleKey, entitled: boolean): boolean {
  return entitled || !MODULE_META[key].premium;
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

/** The free app was switched off on purpose: none of the resting apps takes its place. */
export const NO_FREE_APP = '';

/**
 * The chosen apps that are actually paused. With Premium, all of them. Free,
 * every chosen AI app (Think first stays free) plus one other app: the one the
 * person picked (`freeApp`), or else the one used most before ScreenLimit.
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
 * The schedules that run, and what they close. Free, each of them closes the
 * apps in it that are really paused (`active`), locked or not as it was made;
 * a block without the free app rests. The stored list stays as it is, so with
 * Premium every app in it is back.
 */
export function activeSchedules(schedules: DeepPauseSchedule[], entitled: boolean, active: ReadonlySet<string>): DeepPauseSchedule[] {
  if (entitled) return schedules;
  return schedules
    .map((s) => ({ ...s, packages: s.packages.filter((p) => active.has(p)) }))
    .filter((s) => s.packages.length > 0);
}

/**
 * Another free app ("TikTok instead"): the blocks that closed the old one close
 * the new one too. With no old one (it was switched off), every block does.
 * Only the schedules that change come back. The old app stays in them, for when
 * Premium returns.
 */
export function followFreeApp(schedules: DeepPauseSchedule[], from: string | null, to: string): DeepPauseSchedule[] {
  return schedules
    .filter((s) => (from === null || s.packages.includes(from)) && !s.packages.includes(to))
    .map((s) => ({ ...s, packages: [...s.packages, to] }));
}

/** The strict rules that count: free, only for the free app, also in the version that was loosened today. */
export function activeRules(rules: HardBlockRule[], entitled: boolean, active: ReadonlySet<string>): HardBlockRule[] {
  if (entitled) return rules;
  const own = (packages: string[]) => packages.filter((p) => active.has(p));
  return rules.map((r) => ({
    ...r,
    packages: own(r.packages),
    ...(r.previous ? { previous: r.previous.map((v) => ({ ...v, packages: own(v.packages) })) } : {}),
  }));
}
