import { router } from 'expo-router';
import { create } from 'zustand';

import { BILLING_ENABLED, PREMIUM_PREVIEW } from '@/config/billing';
import { getSetting, setSetting } from '@/db/repositories';
import { FREE_ENTITLEMENT, entitlementValid, type Entitlement, type PremiumFeature } from '@/lib/premium';
import { billingAvailable, configureBilling, fetchEntitlement } from '@/services/billing';

/**
 * Premium. The last entitlement the store confirmed is
 * kept on the phone, so Premium keeps working offline until a few days after
 * its expiry (src/lib/premium.ts). When nothing can be bought in this build —
 * billing switched off — everything is unlocked.
 */

type PremiumState = {
  loaded: boolean;
  entitlement: Entitlement;
  /** The one flag the rest of the app asks. */
  entitled: boolean;
  /** Premium was active on this phone at some time: the free month is for new customers, so do not promise it again. */
  hadPremium: boolean;
  /** Purchases can be made in this build. */
  available: boolean;

  load: () => Promise<void>;
  refresh: () => Promise<void>;
  apply: (e: Entitlement) => Promise<void>;
};

/** Test builds only: look at the app as a free customer (the card in Settings). */
let tryFree = false;

function isEntitled(e: Entitlement, now = Date.now()): boolean {
  if (PREMIUM_PREVIEW) return !tryFree;
  return !BILLING_ENABLED || entitlementValid(e, now);
}

export const usePremium = create<PremiumState>((set, get) => ({
  loaded: false,
  entitlement: FREE_ENTITLEMENT,
  entitled: isEntitled(FREE_ENTITLEMENT),
  hadPremium: false,
  available: billingAvailable(),

  async load() {
    if (PREMIUM_PREVIEW) tryFree = await getSetting('trial.asFree', false);
    const [cached, hadPremium] = await Promise.all([
      getSetting<Entitlement>('entitlement', FREE_ENTITLEMENT),
      getSetting('hadPremium', false),
    ]);
    set({ loaded: true, entitlement: cached, entitled: isEntitled(cached), hadPremium: hadPremium || cached.active });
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
    const hadPremium = get().hadPremium || e.active;
    set({ entitlement: e, entitled: isEntitled(e), hadPremium });
    await Promise.all([setSetting('entitlement', e), setSetting('hadPremium', hadPremium)]);
  },

}));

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

/** Test builds only: switch between the free version and Premium. */
export async function setTryFree(on: boolean): Promise<void> {
  if (!PREMIUM_PREVIEW) return;
  tryFree = on;
  await setSetting('trial.asFree', on);
  usePremium.setState({ entitled: isEntitled(usePremium.getState().entitlement) });
}
