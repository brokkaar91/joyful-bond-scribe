import { create } from 'zustand';

import {
  getSetting,
  insertPause,
  listFactsSeen,
  loadLabArms,
  markFactSeen,
  openCountToday,
  saveLabArms,
  setSetting,
  updatePauseOutcome,
  type PauseOutcome,
} from '@/db/repositories';
import { FACTS, type Fact } from '@/data/facts';
import { calendarDaysBetween } from '@/lib/day';
import type { NeedKey } from '@/data/goals';
import { pickFact, themeForContext } from '@/lib/facts';
import type { Firmness, PauseShape } from '@/lib/firmness';
import { chooseArm, isSuccess, updateArm, type LabArmId } from '@/lib/lab';
import { SAME_VISIT_MS } from '@/config/constants';
import { graceUntil } from '@/lib/pauseDecision';
import { PauseLoopNative } from '@/native/PauseLoopNative';

import { useSettings } from './settings';

/** The block an app is in. `today`: its own, "Done for today" (src/lib/doneForToday.ts), tapped at `since`. */
export type PauseBlock = { label: string; until: number; today?: boolean; since?: number };

/** The pause currently on screen. One at a time, by construction. */
export type ActivePause = {
  /** Row id in `pauses`, so the outcome can be written to the same row. */
  id: number;
  packageName: string;
  appLabel: string;
  category: 'scroll' | 'ai';
  shape: PauseShape;
  arm: LabArmId | null;
  fact: Fact | null;
  openCountToday: number;
  overBudget: boolean;
  /** The block (focus session or schedule) that covers this app now, if any. */
  block: PauseBlock | null;
  /** Set when a blocked website, not an app, was opened (in `packageName`'s browser). */
  site: string | null;
  startedAt: number;
};

export type PauseState = {
  active: ActivePause | null;
  /**
   * When each window ends, per key (`graceKey`): the visit you are in, ten
   * minutes inside a running block, a blocked site you opened anyway.
   */
  grace: Record<string, number>;
  /** Per package: when an early open of a strict block (after its wait) runs out. */
  unlocked: Record<string, number>;

  begin: (params: {
    packageName: string;
    appLabel: string;
    category: 'scroll' | 'ai';
    shape: PauseShape;
    overBudget: boolean;
    isNight: boolean;
    block?: PauseBlock | null;
    site?: string | null;
  }) => Promise<ActivePause>;

  /** "Done for today" was a slip of the thumb: the pause on screen is an ordinary one again. */
  leaveBlock: () => void;

  /** Record what the user did and, if the lab is on, teach the arm. */
  resolve: (
    outcome: PauseOutcome,
    extra?: { need?: NeedKey; alternative?: string; intentionMin?: number; /** Its own clock runs already (a turn, src/services/deal.ts): no window next to it. */ timed?: boolean },
  ) => Promise<void>;

  graceUntilFor: (key: string) => Date | null;
  grantUnlock: (packageName: string, until: Date) => Promise<void>;
  /** A window without a pause of its own: the Scroll limit's "5 more minutes". */
  grantGrace: (packageName: string, until: Date) => Promise<void>;
  /** The user left this app: back within a minute is still the same visit, later is a new opening. */
  leftApp: (packageName: string, at: number) => Promise<void>;
  /** Until when this app may stay open inside a running block: ten minutes after "Open anyway", or an early open. */
  blockWindowUntil: (packageName: string, now?: number) => number | null;
  /**
   * Ends the grace windows of these apps: a Focus started now covers them at
   * once, even if "Open anyway" let them in a few minutes ago.
   */
  endGrace: (packageNames: string[]) => Promise<void>;
  unlockedUntilFor: (packageName: string) => Date | null;
  /** Only the test app, "Test: a new day": the emergency open that runs is over. */
  endUnlocks: () => Promise<void>;
  clear: () => void;
  /** "Delete everything": the windows in memory go with the ones on disk. */
  forget: () => void;
};

/** Grace and unlock windows, per key: when they end (epoch ms). */
export type PauseWindows = { grace: Record<string, number>; unlocked: Record<string, number> };

/**
 * The windows as saved on disk. They are kept in memory for speed, but a window
 * the user was given — above all an early open they waited for — must survive
 * Android closing the app in the background.
 */
export async function loadPauseWindows(): Promise<PauseWindows> {
  return getSetting<PauseWindows>('pauseWindows', { grace: {}, unlocked: {} });
}

function unexpired(map: Record<string, number>, now: number): Record<string, number> {
  return Object.fromEntries(Object.entries(map).filter(([, until]) => until > now));
}

function merged(a: Record<string, number>, b: Record<string, number>): Record<string, number> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}

/**
 * After Android restarts the app, memory starts empty. What is on disk is read
 * in once, before the first change, so a save can never erase a window given
 * before (today's used unlock included); from then on memory is what counts.
 */
let windowsRead: Promise<void> | null = null;
export function readPauseWindows(): Promise<void> {
  windowsRead ??= loadPauseWindows()
    .then((saved) => {
      const s = usePause.getState();
      usePause.setState({ grace: merged(saved.grace, s.grace), unlocked: merged(saved.unlocked, s.unlocked) });
    })
    .catch(() => {
      windowsRead = null;
    });
  return windowsRead;
}

async function savePauseWindows(): Promise<void> {
  const now = Date.now();
  const s = usePause.getState();
  await setSetting('pauseWindows', { grace: unexpired(s.grace, now), unlocked: unexpired(s.unlocked, now) });
}

/**
 * The key a window is kept under: the app, the app inside a running block, or
 * the site in a browser. Inside a block it is a window of its own, so having
 * opened the app just before 23:00 does not keep it open after 23:00.
 */
export function graceKey(packageName: string, site?: string | null, inBlock = false): string {
  if (site) return `site:${site}`;
  return inBlock ? `block:${packageName}` : packageName;
}

/** Told to the native side too, which decides while ScreenLimit is not running. */
function tellNative(packageName: string): void {
  const s = usePause.getState();
  const until = Math.max(s.grace[packageName] ?? 0, s.grace[graceKey(packageName, null, true)] ?? 0, s.unlocked[packageName] ?? 0);
  void PauseLoopNative.setQuietUntil(packageName, new Date(until)).catch(() => undefined);
}

export const usePause = create<PauseState>((set, get) => ({
  active: null,
  grace: {},
  unlocked: {},

  async begin({ packageName, appLabel, category, shape, overBudget, isNight, block = null, site = null }) {
    const settings = useSettings.getState();
    const firmness: Firmness =
      category === 'ai' ? settings.firmness.ai : settings.firmness.scroll;

    // Which pause the lab wants to try (SPEC.md §10). Off ⇒ no arm at all.
    let arm: LabArmId | null = null;
    if (settings.isModuleOn('lab')) {
      const arms = await loadLabArms();
      const days = calendarDaysBetween(new Date(settings.startedAt), new Date());
      arm = chooseArm(arms, days);
    }

    // Only Think first shows a fact, never the same one within 7 days. The other
    // pauses are for breathing; facts have their place in Insights (Geoff, 2026-12-24).
    let fact: Fact | null = null;
    if (category === 'ai' && settings.isModuleOn('facts')) {
      const seen = await listFactsSeen();
      fact = pickFact(FACTS, seen, new Date(), {
        ...(themeForContext({ isNight, category }) ? { theme: themeForContext({ isNight, category })! } : {}),
      });
      if (fact) await markFactSeen(fact.id);
    }

    // A blocked site is counted as itself ("site:reddit.com"), not as every
    // pause in the browser it was opened in.
    const what = graceKey(packageName, site);
    const count = await openCountToday(what);
    const id = await insertPause({
      package: what,
      ts: Date.now(),
      arm,
      firmness,
      loops: shape.loops,
      outcome: null,
      need: null,
      alternative: null,
      intentionMin: null,
      openDurationMs: null,
    });

    const active: ActivePause = {
      id,
      packageName,
      appLabel,
      category,
      shape,
      arm,
      fact,
      openCountToday: count + 1,
      overBudget,
      block,
      site,
      startedAt: Date.now(),
    };
    set({ active });
    return active;
  },

  leaveBlock() {
    const active = get().active;
    if (active) set({ active: { ...active, block: null } });
  },

  async resolve(outcome, extra) {
    const active = get().active;
    if (!active) return;

    await updatePauseOutcome(active.id, {
      outcome,
      ...(extra?.need ? { need: extra.need } : {}),
      ...(extra?.alternative ? { alternative: extra.alternative } : {}),
      ...(extra?.intentionMin ? { intentionMin: extra.intentionMin } : {}),
    });

    // Opening starts a window, so the user is not paused again at once. What
    // happens next (the Scroll limit, a block that comes back) is up to the
    // foreground watcher, which knows when they are really in the app.
    if ((outcome === 'opened' || outcome === 'intention') && !extra?.timed) {
      const until = graceUntil(new Date(), extra?.intentionMin);
      // A website's window is its own: opening reddit.com does not open every
      // other blocked site in that browser.
      const key = graceKey(active.packageName, active.site, active.block !== null);
      await readPauseWindows();
      set({ grace: { ...get().grace, [key]: until.getTime() } });
      if (!active.site) tellNative(active.packageName);
      await savePauseWindows();
    }

    // Teach the lab. "Opened" is only judged once we know how long they stayed,
    // which the foreground watcher fills in later, so we skip it here.
    // 'opened'/'intention' are judged later, once we know how long they stayed;
    // 'blocked' is not an arm outcome at all — the user never saw a pause.
    if (active.arm && outcome !== 'opened' && outcome !== 'intention' && outcome !== 'blocked') {
      const arms = await loadLabArms();
      const next = arms.map((a) => (a.id === active.arm ? updateArm(a, isSuccess(outcome)) : a));
      await saveLabArms(next);
    }

    set({ active: null });
  },

  graceUntilFor(key) {
    const until = get().grace[key];
    return until ? new Date(until) : null;
  },

  async grantUnlock(packageName, until) {
    await readPauseWindows();
    set({ unlocked: { ...get().unlocked, [packageName]: until.getTime() } });
    tellNative(packageName);
    await savePauseWindows();
  },

  async endGrace(packageNames) {
    await readPauseWindows();
    const ending = new Set(packageNames.flatMap((p) => [graceKey(p), graceKey(p, null, true)]));
    set({ grace: Object.fromEntries(Object.entries(get().grace).filter(([k]) => !ending.has(k))) });
    for (const p of packageNames) tellNative(p);
    await savePauseWindows();
  },

  async grantGrace(packageName, until) {
    await readPauseWindows();
    set({ grace: { ...get().grace, [packageName]: Math.max(get().grace[packageName] ?? 0, until.getTime()) } });
    tellNative(packageName);
    await savePauseWindows();
  },

  async leftApp(packageName, at) {
    await readPauseWindows();
    // Not the longest of the two: leaving ends the visit, however long it was
    // still allowed to last. The window inside a block is a different one.
    set({ grace: { ...get().grace, [packageName]: at + SAME_VISIT_MS } });
    tellNative(packageName);
    await savePauseWindows();
  },

  blockWindowUntil(packageName, now = Date.now()) {
    const until = Math.max(get().grace[graceKey(packageName, null, true)] ?? 0, get().unlocked[packageName] ?? 0);
    return until > now ? until : null;
  },

  unlockedUntilFor(packageName) {
    const until = get().unlocked[packageName];
    return until ? new Date(until) : null;
  },

  async endUnlocks() {
    await readPauseWindows();
    set({ unlocked: {} });
    await savePauseWindows();
  },

  clear() {
    set({ active: null });
  },

  forget() {
    set({ active: null, grace: {}, unlocked: {} });
  },
}));
