import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/repositories';
import { NOTHING_CLOSED, notTodayUntil, tidyClosed, type ClosedApps } from '@/lib/closed';

/**
 * Which apps the user closed (src/lib/closed.ts), for the screens and for the
 * watcher. On disk under one key, read once; `0` minutes in the App limits
 * keeps meaning "no limit", so closed apps are kept here, apart.
 */
type ClosedState = ClosedApps & {
  loaded: boolean;
  load: () => Promise<void>;
  setClosed: (packageName: string, closed: boolean) => Promise<void>;
  setWhenUp: (packageNames: string[], on: boolean) => Promise<void>;
  /** "Not today anymore": closed until 06:00. */
  notTodayAnymore: (packageName: string, now?: Date) => Promise<void>;
  endNotToday: (packageName: string) => Promise<void>;
  /** Apps that are no longer chosen take their settings with them. */
  tidy: (chosen: string[]) => Promise<void>;
  /** "Delete everything", and after a restart in the tests. */
  forget: () => void;
};

let reading: Promise<void> | null = null;

export const useClosed = create<ClosedState>((set, get) => {
  async function change(next: Partial<ClosedApps>): Promise<void> {
    set(next);
    const { closed, whenUp, notToday } = get();
    await setSetting('closedApps', { closed, whenUp, notToday });
  }
  return {
    ...NOTHING_CLOSED,
    loaded: false,

    load() {
      reading ??= getSetting<ClosedApps>('closedApps', NOTHING_CLOSED)
        .then((saved) => set({ ...NOTHING_CLOSED, ...saved, loaded: true }))
        .catch(() => {
          reading = null;
        });
      return reading;
    },
    async setClosed(packageName, closed) {
      await get().load();
      const rest = get().closed.filter((p) => p !== packageName);
      await change({ closed: closed ? [...rest, packageName] : rest });
    },
    async setWhenUp(packageNames, on) {
      await get().load();
      const rest = get().whenUp.filter((p) => !packageNames.includes(p));
      await change({ whenUp: on ? [...rest, ...packageNames] : rest });
    },
    async notTodayAnymore(packageName, now = new Date()) {
      await get().load();
      await change({ notToday: { ...get().notToday, [packageName]: notTodayUntil(now) } });
    },
    async endNotToday(packageName) {
      await get().load();
      await change({ notToday: Object.fromEntries(Object.entries(get().notToday).filter(([p]) => p !== packageName)) });
    },
    async tidy(chosen) {
      await get().load();
      await change(tidyClosed(get(), chosen, Date.now()));
    },
    forget() {
      reading = null;
      set({ ...NOTHING_CLOSED, loaded: false });
    },
  };
});
