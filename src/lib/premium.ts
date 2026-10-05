import { MODULE_META, type ModuleKey } from '@/config/features';
import type { DeepPauseSchedule, DeepPauseSession } from './deepPause';
import { PACT_ID } from './pact';
import { tr } from '@/i18n';

/**
 * What the free version includes, and what happens to the rest when Premium is
 * not (or no longer) active. Everything here is pure; the store and the
 * watcher only ask it questions.
 *
 * The free version must be good enough to recommend (docs/DECISIONS.md,
 * 2026-09-24): pauses, Think first, the daily limit, three apps and one block.
 * When Premium ends nothing locks anyone in: strict blocks end, extra blocks
 * rest, and the chosen apps beyond three simply stop being paused.
 */

export const FREE_LIMITS = {
  /** Apps with a block screen. AI apps with Think first do not count. */
  scrollApps: 3,
  /** Blocks with set times (Bedtime, Deep work…). */
  schedules: 1,
  /** Longest Focus-now session. */
  focusMinutes: 30,
} as const;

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
  | 'doomscroll'
  | 'schedules'
  | 'focus'
  | 'strict'
  | 'feed'
  | 'websites'
  | 'browserAi'
  | 'lab'
  | 'report'
  | 'timeBack'
  | 'circle';

export const PREMIUM_FEATURE_COPY: Record<PremiumFeature, string> = {
  get apps() {
    return tr('Block every app that pulls you in');
  },
  get doomscroll() {
    return tr('Set your own doomscroll limit, and let the screen dim');
  },
  get schedules() {
    return tr('As many blocks as your days need');
  },
  get focus() {
    return tr('Focus for as long as you want');
  },
  get strict() {
    return tr('Blocks you can’t stop halfway');
  },
  get feed() {
    return tr('Keep the app, lose the feed');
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
  get report() {
    return tr('Your full weekly report');
  },
  get timeBack() {
    return tr('All your time back, since day one');
  },
  get circle() {
    return tr('Do it together with someone');
  },
};

/** The module a paywalled feature belongs to, if any. */
export const FEATURE_MODULE: Partial<Record<PremiumFeature, ModuleKey>> = {
  strict: 'hard',
  feed: 'feed',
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

/**
 * The chosen apps that are actually paused. With Premium, all of them. Free,
 * every chosen AI app (Think first stays free) plus three other apps: the ones
 * used most before ScreenLimit, so the limit keeps the apps that matter most.
 */
export function activeApps(
  apps: AppLike[],
  entitled: boolean,
  usageBefore: Record<string, number> = {},
): Set<string> {
  const chosen = apps.filter((a) => a.selected);
  if (entitled) return new Set(chosen.map((a) => a.package));
  const ai = chosen.filter((a) => a.category === 'ai');
  const other = chosen
    .filter((a) => a.category !== 'ai')
    .sort(
      (a, b) =>
        (usageBefore[b.package] ?? 0) - (usageBefore[a.package] ?? 0) || a.package.localeCompare(b.package),
    )
    .slice(0, FREE_LIMITS.scrollApps);
  return new Set([...ai, ...other].map((a) => a.package));
}

/** How many more non-AI apps can be chosen for free; Infinity with Premium. */
export function appsLeft(apps: AppLike[], entitled: boolean): number {
  if (entitled) return Infinity;
  const used = apps.filter((a) => a.selected && a.category !== 'ai').length;
  return Math.max(0, FREE_LIMITS.scrollApps - used);
}

/**
 * The schedules that run. Free, only the first enabled one (in the order they
 * were made), and never as a strict block.
 */
export function activeSchedules(schedules: DeepPauseSchedule[], entitled: boolean): DeepPauseSchedule[] {
  if (entitled) return schedules;
  // The pact's evening block is part of the pact, which is free; it never
  // takes the one free block, nor is it switched off by it.
  const pact = schedules.filter((s) => s.enabled && s.id === PACT_ID);
  const first = schedules.find((s) => s.enabled && s.id !== PACT_ID);
  return [...pact, ...(first ? [first] : [])].map((s) => ({ ...s, unbreakable: false }));
}

/** The blocks that count towards the free limit: all but the pact's own. */
export function ownBlockCount(schedules: readonly { id: string }[]): number {
  return schedules.filter((s) => s.id !== PACT_ID).length;
}

/** Free, a strict session ends the moment Premium does; a normal focus keeps going. */
export function activeSessions(sessions: DeepPauseSession[], entitled: boolean): DeepPauseSession[] {
  return entitled ? sessions : sessions.filter((s) => !s.unbreakable);
}

/** Whether another schedule may be made. */
export function canAddSchedule(existing: number, entitled: boolean): boolean {
  return entitled || existing < FREE_LIMITS.schedules;
}

/** Whether a Focus-now of this length may be started. */
export function canFocusFor(minutes: number, entitled: boolean): boolean {
  return entitled || minutes <= FREE_LIMITS.focusMinutes;
}
