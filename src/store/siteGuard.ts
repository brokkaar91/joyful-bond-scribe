import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/repositories';
import { DEFAULT_SITE_GUARD, settle, type SiteGuard } from '@/lib/siteGuard';

/**
 * Gambling and adult sites (src/lib/siteGuard.ts), kept on the phone in the
 * settings table. Every change is saved, then the native side is told what to
 * read and block (syncNativeWatchLists).
 */
const KEY = 'siteGuard';

type SiteGuardState = {
  guard: SiteGuard;
  loaded: boolean;
  load: () => Promise<SiteGuard>;
  /** Save a new guard; a lock whose time is up is dropped first. */
  save: (next: SiteGuard) => Promise<void>;
};

export const useSiteGuard = create<SiteGuardState>((set) => ({
  guard: DEFAULT_SITE_GUARD,
  loaded: false,

  async load() {
    const stored = await getSetting<Partial<SiteGuard> | null>(KEY, null);
    const guard = settle({ ...DEFAULT_SITE_GUARD, ...(stored ?? {}) }, Date.now());
    set({ guard, loaded: true });
    return guard;
  },

  async save(next) {
    const guard = settle(next, Date.now());
    set({ guard, loaded: true });
    await setSetting(KEY, guard);
    // Late import: the watcher imports this store.
    const { syncNativeWatchLists } = await import('@/services/foregroundWatcher');
    await syncNativeWatchLists();
  },
}));

/** The guard as it stands, loading it first if needed. */
export async function currentSiteGuard(): Promise<SiteGuard> {
  const state = useSiteGuard.getState();
  return settle(state.loaded ? state.guard : await state.load(), Date.now());
}
