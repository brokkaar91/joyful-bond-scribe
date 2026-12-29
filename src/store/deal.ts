import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/repositories';
import { NOTHING_YET, changeDeal, dealDay, dealDayStart, dealOn, fromTomorrow, leaveApp, together, withRecord, wholeLog, type Covered, type Deal, type DealLog, type DealRecord, type Others, type SavedDeal } from '@/lib/deal';

/**
 * The agreement (src/lib/deal.ts): one for all chosen apps, and the time in each
 * per day. Read once at the start, then memory is what counts, like the pause
 * windows; every change is saved before it is used.
 */
export type DealState = {
  loaded: boolean;
  /** Null until the setup made one. */
  saved: SavedDeal | null;
  /** The apps it holds for now, and the first day of each in it. On the free version that is one. */
  apps: Covered;
  log: DealLog;
  /** The app they are in now, without a shield over it, and since when. On disk too: Android may close Turtle Mode meanwhile. */
  visit: Visit | null;

  load: () => Promise<void>;
  /** From now on it holds for exactly these apps. Without an agreement yet they get `first`. */
  cover: (packages: string[], first: () => Deal, now?: Date) => Promise<void>;
  /** A new sentence. True when (part of) it waits until tomorrow. */
  change: (wanted: Deal, now?: Date) => Promise<boolean>;
  /** The setup: this sentence holds at once, whatever was there, also when it is late already. */
  begin: (deal: Deal, now?: Date) => Promise<void>;
  record: (packageName: string, record: DealRecord, now?: Date) => Promise<void>;
  /** They are in this app from now on. Again for the same app: nothing changes. */
  enter: (packageName: string, now?: Date) => Promise<void>;
  /** They left it: the time since then is kept, or `ms` when Android's log says how long it was. */
  leave: (packageName: string, at: number, ms?: number) => Promise<void>;
  /** Something about this app today that is not time, like the emergency open. */
  note: (packageName: string, add: (record: DealRecord) => DealRecord, now?: Date) => Promise<void>;
  /** From tomorrow on this is the sentence; today stays as it is. */
  changeTomorrow: (wanted: Deal, now?: Date) => Promise<void>;
  /** Only the test app: today starts over, and what waited for tomorrow holds now. */
  startDayOver: (now?: Date) => Promise<void>;
  /** "Delete everything": what is in memory goes with what is on disk. */
  forget: () => void;
};

export type Visit = { pkg: string; since: number };
type Kept = { saved: SavedDeal | null; apps: Covered };

let reading: Promise<void> | null = null;

export const useDeal = create<DealState>((set, get) => {
  const save = () => setSetting('agreement', { saved: get().saved, apps: get().apps } satisfies Kept);
  /** On a split screen the sentence can change while they are in an app: what went before counts by the old one. */
  const countVisit = async (now: Date) => {
    const { visit } = get();
    if (!visit) return;
    await get().leave(visit.pkg, now.getTime());
    await get().enter(visit.pkg, now);
  };
  const fresh = (deal: Deal, now: Date): SavedDeal => ({ deal, started: get().saved?.started ?? dealDay(now), changedAt: now.getTime() });
  return {
    loaded: false,
    saved: null,
    apps: {},
    log: {},
    visit: null,

    load() {
      reading ??= Promise.all([getSetting<Kept>('agreement', { saved: null, apps: {} }), getSetting<DealLog>('dealLog', {}), getSetting<Visit | null>('dealVisit', null)])
        .then(([kept, log, visit]) => set({ loaded: true, ...kept, log: wholeLog(log), visit }))
        .catch(() => {
          reading = null;
        });
      return reading;
    },

    async cover(packages, first, now = new Date()) {
      await get().load();
      const { apps, saved } = get();
      const same = packages.length === Object.keys(apps).length && packages.every((p) => apps[p]);
      if (same && (saved || packages.length === 0)) return;
      set({
        apps: Object.fromEntries(packages.map((p) => [p, apps[p] ?? dealDay(now)])),
        saved: saved ?? (packages.length > 0 ? fresh(first(), now) : null),
      });
      await save();
    },

    async change(wanted, now = new Date()) {
      await get().load();
      await countVisit(now);
      const before = get().saved ?? fresh(wanted, now);
      const { saved, waits } = changeDeal(before, wanted, openedToday(get(), now), now);
      set({ saved });
      await save();
      return waits;
    },

    async begin(deal, now = new Date()) {
      await get().load();
      set({ saved: fresh(deal, now) });
      await save();
    },

    async record(packageName, record, now = new Date()) {
      // Without waiting when it is in memory: leaving and coming back follow each other fast.
      if (!get().loaded) await get().load();
      set({ log: withRecord(get().log, dealDay(now), packageName, record) });
      await setSetting('dealLog', get().log);
    },

    async enter(packageName, now = new Date()) {
      const was = get().visit;
      if (was?.pkg === packageName) return;
      if (was) await get().leave(was.pkg, now.getTime());
      const visit = { pkg: packageName, since: now.getTime() };
      set({ visit });
      await setSetting('dealVisit', visit);
    },

    async leave(packageName, at, ms) {
      const now = new Date(at);
      const since = sinceOf(get(), packageName, now);
      if (since === null) return;
      const deal = dealOf(get(), packageName, now);
      // In memory first and in one go: the shield that comes up next counts on it.
      const log = deal ? withRecord(get().log, dealDay(now), packageName, leaveApp(recordOf(get(), packageName, now), deal, since, at, ms)) : get().log;
      set({ visit: null, log });
      await Promise.all([setSetting('dealVisit', null), setSetting('dealLog', log)]);
    },

    async note(packageName, add, now = new Date()) {
      await get().load();
      const deal = dealOf(get(), packageName, now);
      if (deal) await get().record(packageName, add({ ...recordOf(get(), packageName, now), day: deal.day }), now);
    },

    async changeTomorrow(wanted, now = new Date()) {
      await get().load();
      const { saved } = get();
      if (!saved) return;
      set({ saved: fromTomorrow(saved, wanted, now) });
      await save();
    },

    async startDayOver(now = new Date()) {
      await get().load();
      const { [dealDay(now)]: _today, ...log } = get().log;
      const { saved } = get();
      set({ log, visit: null, saved: saved && { deal: saved.next?.deal ?? saved.deal, started: saved.started, changedAt: saved.changedAt } });
      await Promise.all([save(), setSetting('dealLog', log), setSetting('dealVisit', null)]);
    },

    forget() {
      reading = null;
      set({ loaded: false, saved: null, apps: {}, log: {}, visit: null });
    },
  };
});

/** This app today, without the visit that is going on (sinceOf). */
export function recordOf(s: Pick<DealState, 'log'>, packageName: string, now: Date): DealRecord {
  return s.log[dealDay(now)]?.[packageName] ?? NOTHING_YET;
}

/** The records of today of every app in the agreement. */
export function recordsToday(s: Pick<DealState, 'log' | 'apps'>, now: Date, without?: string): DealRecord[] {
  const today = s.log[dealDay(now)] ?? {};
  return Object.keys(s.apps).flatMap((p) => (p === without || !today[p] ? [] : [today[p]]));
}

export const othersOf = (s: Pick<DealState, 'log' | 'apps'>, packageName: string, now: Date): Others => together(recordsToday(s, now, packageName));

/** Whether any app of the agreement was opened today: then a looser sentence waits until tomorrow. */
export const openedToday = (s: Pick<DealState, 'log' | 'apps'>, now: Date): boolean => recordsToday(s, now).some((r) => r.opens > 0);

/** Since when they are in this app now, or null. A visit from before 06:00 counts from there: that is where the new day began. */
export function sinceOf(s: Pick<DealState, 'visit'>, packageName: string, now: Date): number | null {
  return s.visit?.pkg === packageName ? Math.max(s.visit.since, dealDayStart(now).getTime()) : null;
}

/** What the agreement says today, or null when there is none. */
export const dealToday = (s: Pick<DealState, 'saved'>, now: Date): Deal | null => (s.saved ? dealOn(s.saved, dealDay(now)) : null);

/** The same, for an app: null when the agreement does not hold for it. */
export function dealOf(s: Pick<DealState, 'saved' | 'apps'>, packageName: string, now: Date): Deal | null {
  return s.apps[packageName] ? dealToday(s, now) : null;
}
