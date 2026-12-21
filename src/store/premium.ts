import { router } from 'expo-router';
import { create } from 'zustand';

import { BILLING_ENABLED, PREMIUM_PREVIEW } from '@/config/billing';
import { PROEF } from '@/config/trial';
import { getSetting, setSetting } from '@/db/repositories';
import { startChallenge, type Challenge } from '@/lib/challenge';
import { FREE_ENTITLEMENT, entitlementValid, type Entitlement, type PremiumFeature } from '@/lib/premium';
import { useTrial } from '@/store/trial';
import { billingAvailable, configureBilling, fetchEntitlement } from '@/services/billing';

/**
 * Premium and the 7-day challenge. The last entitlement the store confirmed is
 * kept on the phone, so Premium keeps working offline until a few days after
 * its expiry (src/lib/premium.ts). When nothing can be bought in this build —
 * billing switched off — everything is unlocked.
 */

type PremiumState = {
  loaded: boolean;
  entitlement: Entitlement;
  /** The one flag the rest of the app asks. */
  entitled: boolean;
  /** Purchases can be made in this build. */
  available: boolean;
  challenge: Challenge | null;

  load: () => Promise<void>;
  refresh: () => Promise<void>;
  apply: (e: Entitlement) => Promise<void>;
  beginChallenge: (params: { packages: string[]; baselineDaily: number; trialEndsAt?: number | null }) => Promise<Challenge>;
  markResultSeen: () => Promise<void>;
  adoptChallengeApps: (params: { packages: string[]; baselineDaily: number }) => Promise<void>;
};

function isEntitled(e: Entitlement, now = Date.now()): boolean {
  // The trial app can also be tried as a free customer (docs/PROEF.md).
  if (PROEF && useTrial.getState().asFree) return false;
  return !BILLING_ENABLED || PREMIUM_PREVIEW || entitlementValid(e, now);
}

export const usePremium = create<PremiumState>((set, get) => ({
  loaded: false,
  entitlement: FREE_ENTITLEMENT,
  entitled: isEntitled(FREE_ENTITLEMENT),
  available: billingAvailable(),
  challenge: null,

  async load() {
    const [cached, challenge] = await Promise.all([
      getSetting<Entitlement>('entitlement', FREE_ENTITLEMENT),
      getSetting<Challenge | null>('challenge', null),
    ]);
    set({ loaded: true, entitlement: cached, entitled: isEntitled(cached), challenge });
    configureBilling((e) => void get().apply(e));
    // The store's answer replaces the cache; offline, the cache stands.
    void get().refresh();
  },

  async refresh() {
    const fresh = await fetchEntitlement();
    if (fresh) await get().apply(fresh);
    // Offline, time still passes: a cached expiry can run out.
    else set({ entitled: isEntitled(get().entitlement) });
  },

  async apply(e) {
    set({ entitlement: e, entitled: isEntitled(e) });
    await setSetting('entitlement', e);
  },

  async beginChallenge(params) {
    const challenge = startChallenge({ now: new Date(), ...params });
    set({ challenge });
    await setSetting('challenge', challenge);
    return challenge;
  },

  async markResultSeen() {
    const c = get().challenge;
    if (!c || c.resultSeen) return;
    const challenge = { ...c, resultSeen: true };
    set({ challenge });
    await setSetting('challenge', challenge);
  },

  async adoptChallengeApps({ packages, baselineDaily }) {
    const c = get().challenge;
    if (!c || c.packages.length > 0 || packages.length === 0) return;
    const challenge = { ...c, packages, baselineDaily };
    set({ challenge });
    await setSetting('challenge', challenge);
  },
}));

/** The trial app: everything open, or as a free customer. Nothing is bought either way. */
export async function tryAsFree(asFree: boolean): Promise<void> {
  await useTrial.getState().setAsFree(asFree);
  usePremium.setState({ entitled: isEntitled(usePremium.getState().entitlement) });
}

let lastExpiryRefresh = 0;

/**
 * For code outside React: is Premium active right now? Checked against the
 * clock too, because the detection runs for days in the background without the
 * app being opened: a cancelled subscription must end when it expires, not
 * the next time someone opens ScreenLimit.
 */
export function isPremium(now = Date.now()): boolean {
  const state = usePremium.getState();
  if (!state.entitled) return false;
  if (isEntitled(state.entitlement, now)) return true;
  // The stored expiry has passed: Premium ends now (the listeners in the root
  // layout tell the native side), and the store is asked in case it renewed.
  // Deferred: this can be asked while a screen renders.
  setTimeout(() => usePremium.setState({ entitled: isEntitled(usePremium.getState().entitlement) }), 0);
  if (now - lastExpiryRefresh > 60_000) {
    lastExpiryRefresh = now;
    void state.refresh();
  }
  return false;
}

/**
 * Guard for a Premium action. Returns true when it may go ahead; otherwise it
 * opens the paywall for that feature and returns false.
 */
export function requirePremium(feature: PremiumFeature): boolean {
  if (isPremium()) return true;
  router.push({ pathname: '/paywall', params: { source: 'feature', feature } });
  return false;
}
