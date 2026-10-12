import { create } from 'zustand';

import { DETOX_TOGETHER_ENABLED } from '@/config/features';
import { getSetting, setSetting } from '@/db/repositories';
import {
  cachedLeague,
  fetchLeague,
  leaveLeague,
  myDetox,
  reportFinishedDays,
  type LeagueView,
  type MyDetox,
} from '@/services/detox';

/**
 * Detox Together on this phone: the league as last seen and this phone's own
 * detox (its usual day and goal, which never leave the phone). Empty and inert
 * while DETOX_TOGETHER_ENABLED is false.
 */
type DetoxState = {
  loaded: boolean;
  mine: MyDetox | null;
  league: LeagueView | null;
  /** "Not now" on Today's invitation card; Settings keeps the way in. */
  startHidden: boolean;
  /** The morning note about yesterday; on unless switched off in Settings. */
  morningOn: boolean;
  /** Read what is stored, so screens can draw at once. */
  load: () => Promise<void>;
  /** Send finished days, then fetch the league. */
  refresh: () => Promise<void>;
  set: (league: LeagueView | null) => Promise<void>;
  leave: () => Promise<void>;
  hideStart: () => Promise<void>;
  setMorning: (on: boolean) => Promise<void>;
};

export const useDetox = create<DetoxState>((set, get) => ({
  loaded: false,
  mine: null,
  league: null,
  startHidden: false,
  morningOn: true,

  async load() {
    if (!DETOX_TOGETHER_ENABLED) {
      set({ loaded: true });
      return;
    }
    const [mine, league, startHidden, morningOn] = await Promise.all([
      myDetox(),
      cachedLeague(),
      getSetting<boolean>('detoxStartHidden', false),
      getSetting<boolean>('detoxMorning', true),
    ]);
    set({ mine, league: mine ? league : null, startHidden, morningOn, loaded: true });
  },

  async refresh() {
    if (!DETOX_TOGETHER_ENABLED) return;
    if (!get().loaded) await get().load();
    if (!get().mine) return;
    await reportFinishedDays().catch(() => 0);
    const league = await fetchLeague().catch(() => null);
    set({ league, mine: await myDetox() });
  },

  async set(league) {
    set({ league, mine: await myDetox() });
  },

  async leave() {
    await leaveLeague();
    set({ league: null, mine: null });
  },

  async hideStart() {
    await setSetting('detoxStartHidden', true);
    set({ startHidden: true });
  },

  async setMorning(on) {
    await setSetting('detoxMorning', on);
    set({ morningOn: on });
  },
}));
