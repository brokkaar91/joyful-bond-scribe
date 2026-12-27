import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/repositories';
import { MOST_INSTEAD, nextInstead, withSeen, type Seen } from '@/lib/instead';

/** What they do instead of their apps (src/lib/instead.ts): one list for all of them, and when each was on the shield. */
type InsteadState = {
  loaded: boolean;
  chosen: string[];
  seen: Seen;
  load: () => Promise<void>;
  choose: (list: string[]) => Promise<void>;
  /** The one for this moment, and from now on it was seen: the next time it is another. `not`: the one they see now. Null without a list. */
  take: (not?: string, now?: Date) => Promise<string | null>;
  /** "Delete everything". */
  forget: () => void;
};

let reading: Promise<void> | null = null;

export const useInstead = create<InsteadState>((set, get) => ({
  loaded: false,
  chosen: [],
  seen: {},

  load() {
    reading ??= Promise.all([getSetting<string[]>('instead', []), getSetting<Seen>('insteadSeen', {})])
      .then(([chosen, seen]) => set({ loaded: true, chosen, seen }))
      .catch(() => {
        reading = null;
      });
    return reading;
  },

  async choose(list) {
    await get().load();
    set({ chosen: list.slice(0, MOST_INSTEAD) });
    await setSetting('instead', get().chosen);
  },

  async take(not, now = new Date()) {
    await get().load();
    const next = nextInstead(get().chosen, get().seen, now, not);
    if (next === null) return null;
    set({ seen: withSeen(get().seen, next, now.getTime()) });
    await setSetting('insteadSeen', get().seen).catch(() => undefined);
    return next;
  },

  forget() {
    reading = null;
    set({ loaded: false, chosen: [], seen: {} });
  },
}));
