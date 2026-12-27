import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/repositories';
import { addDays } from '@/lib/day';
import { NO_TURNS, changeDeal, dealDay, dealOn, fromTomorrow, withRecord, type Deal, type DealLog, type DealRecord, type SavedDeal } from '@/lib/deal';

/**
 * The agreements (src/lib/deal.ts): one per app, and the turns taken per day.
 * Read once at the start, then memory is what counts, like the pause windows;
 * every change is saved before it is used.
 */
export type DealState = {
  loaded: boolean;
  /** What an app chosen later starts with: the sentence from the setup, or the last one given to all apps. */
  base: Deal | null;
  deals: Record<string, SavedDeal>;
  log: DealLog;

  load: () => Promise<void>;
  /** Apps without an agreement get one. */
  ensure: (packages: string[], first: (packageName: string) => Deal, now?: Date) => Promise<void>;
  /** A new sentence for one app. True when (part of) it waits until tomorrow. */
  change: (packageName: string, wanted: Deal, now?: Date) => Promise<boolean>;
  /** The same sentence for these apps, and for every app chosen later. */
  changeAll: (packages: string[], wanted: Deal, now?: Date) => Promise<boolean>;
  /** The setup: this sentence holds at once for these apps, whatever was there, also when it is late already. */
  begin: (packages: string[], deal: Deal, now?: Date) => Promise<void>;
  record: (packageName: string, record: DealRecord, now?: Date) => Promise<void>;
  /** Something about this app today that is not a turn, like the emergency open. */
  note: (packageName: string, add: (record: DealRecord) => DealRecord, now?: Date) => Promise<void>;
  /** From tomorrow on this is the sentence; today stays as it is. */
  changeTomorrow: (packageName: string, wanted: Deal, now?: Date) => Promise<void>;
  /** Only the test app: today starts over, and what waited for tomorrow holds now. */
  startDayOver: (now?: Date) => Promise<void>;
  /** "Delete everything": what is in memory goes with what is on disk. */
  forget: () => void;
};

type Saved = { base: Deal | null; deals: Record<string, SavedDeal> };

let reading: Promise<void> | null = null;

export const useDeal = create<DealState>((set, get) => {
  const saveDeals = () => setSetting('deals', { base: get().base, deals: get().deals } satisfies Saved);
  return {
    loaded: false,
    base: null,
    deals: {},
    log: {},

    load() {
      reading ??= Promise.all([getSetting<Saved>('deals', { base: null, deals: {} }), getSetting<DealLog>('dealLog', {})])
        .then(([saved, log]) => set({ loaded: true, base: saved.base, deals: saved.deals, log }))
        .catch(() => {
          reading = null;
        });
      return reading;
    },

    async ensure(packages, first, now = new Date()) {
      await get().load();
      const missing = packages.filter((p) => !get().deals[p]);
      if (missing.length === 0) return;
      const added = Object.fromEntries(missing.map((p) => [p, { deal: first(p), started: dealDay(now), changedAt: now.getTime() }]));
      set({ deals: { ...added, ...get().deals } });
      await saveDeals();
    },

    async change(packageName, wanted, now = new Date()) {
      await get().load();
      const before = get().deals[packageName] ?? { deal: wanted, started: dealDay(now), changedAt: now.getTime() };
      const { saved, waits } = changeDeal(before, wanted, recordOf(get(), packageName, now), now);
      set({ deals: { ...get().deals, [packageName]: saved } });
      await saveDeals();
      return waits;
    },

    async changeAll(packages, wanted, now = new Date()) {
      await get().load();
      set({ base: wanted });
      let waits = false;
      for (const p of packages) waits = (await get().change(p, wanted, now)) || waits;
      await saveDeals();
      return waits;
    },

    async begin(packages, deal, now = new Date()) {
      await get().load();
      const fresh = Object.fromEntries(packages.map((p) => [p, { deal, started: get().deals[p]?.started ?? dealDay(now), changedAt: now.getTime() }]));
      set({ base: deal, deals: { ...get().deals, ...fresh } });
      await saveDeals();
    },

    async record(packageName, record, now = new Date()) {
      // Without waiting when it is in memory: leaving and coming back follow each other fast.
      if (!get().loaded) await get().load();
      set({ log: withRecord(get().log, dealDay(now), packageName, record) });
      await setSetting('dealLog', get().log);
    },

    async note(packageName, add, now = new Date()) {
      await get().load();
      const deal = dealOf(get(), packageName, now);
      if (!deal) return;
      const kept = get().log[dealDay(now)]?.[packageName];
      // A first line about today says what was agreed too, like the one a turn makes.
      await get().record(packageName, add(kept ?? { ...recordOf(get(), packageName, now), times: deal.times, minutes: deal.minutes }), now);
    },

    async changeTomorrow(packageName, wanted, now = new Date()) {
      await get().load();
      const saved = get().deals[packageName];
      if (!saved) return;
      set({ deals: { ...get().deals, [packageName]: fromTomorrow(saved, wanted, now) } });
      await saveDeals();
    },

    async startDayOver(now = new Date()) {
      await get().load();
      const { [dealDay(now)]: _today, ...log } = get().log;
      const deals = Object.fromEntries(
        Object.entries(get().deals).map(([p, s]) => [p, { deal: s.next?.deal ?? s.deal, started: s.started, changedAt: s.changedAt }]),
      );
      set({ log, deals });
      await Promise.all([saveDeals(), setSetting('dealLog', log)]);
    },

    forget() {
      reading = null;
      set({ loaded: false, base: null, deals: {}, log: {} });
    },
  };
});

/** This app's turns today. A turn taken just before 06:00 runs on into the new day, without counting for it. */
export function recordOf(s: Pick<DealState, 'log'>, packageName: string, now: Date): DealRecord {
  const today = s.log[dealDay(now)]?.[packageName];
  if (today) return today;
  const until = s.log[dealDay(addDays(now, -1))]?.[packageName]?.until ?? 0;
  return until > now.getTime() ? { ...NO_TURNS, until } : NO_TURNS;
}

/** This app's sentence today, or null when it has none. */
export function dealOf(s: Pick<DealState, 'deals'>, packageName: string, now: Date): Deal | null {
  const saved = s.deals[packageName];
  return saved ? dealOn(saved, dealDay(now)) : null;
}
