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
import { graceUntil } from '@/lib/pauseDecision';
import { PauseLoopNative } from '@/native/PauseLoopNative';

import { useSettings } from './settings';
import { doomscrollStart } from '@/services/doomscroll';
import { startNudgeSession } from '@/services/nudges';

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
  block: { label: string; until: number } | null;
  /** Set when a blocked website, not an app, was opened (in `packageName`'s browser). */
  site: string | null;
  startedAt: number;
};

export type PauseState = {
  active: ActivePause | null;
  /** Per package: when the grace window ends. Kept in memory, not on disk. */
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
    block?: { label: string; until: number } | null;
    site?: string | null;
  }) => Promise<ActivePause>;

  /** Record what the user did and, if the lab is on, teach the arm. */
  resolve: (
    outcome: PauseOutcome,
    extra?: { need?: NeedKey; alternative?: string; intentionMin?: number },
  ) => Promise<void>;

  graceUntilFor: (packageName: string) => Date | null;
  grantUnlock: (packageName: string, until: Date) => Promise<void>;
  /** A grace window without a pause of its own: the Doomscroll limit's "5 more minutes". */
  grantGrace: (packageName: string, until: Date) => Promise<void>;
  /**
   * Ends the grace windows of these apps: a Focus started now covers them at
   * once, even if "Open anyway" let them in a few minutes ago.
   */
  endGrace: (packageNames: string[]) => Promise<void>;
  unlockedUntilFor: (packageName: string) => Date | null;
  clear: () => void;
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
 * Save on top of what is already saved: after Android restarts the app,
 * memory starts empty, and a save from memory alone would erase windows
 * given before — today's used unlock included.
 */
async function savePauseWindows(windows: PauseWindows): Promise<void> {
  const now = Date.now();
  const saved = await loadPauseWindows();
  await setSetting('pauseWindows', {
    grace: unexpired(merged(saved.grace, windows.grace), now),
    unlocked: unexpired(merged(saved.unlocked, windows.unlocked), now),
  });
}

/** The key a grace window is kept under: the app, or the site in a browser. */
export function graceKey(packageName: string, site: string | null | undefined): string {
  return site ? `site:${site}` : packageName;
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

    // At most one fact per pause, never repeated within 7 days.
    let fact: Fact | null = null;
    if (settings.isModuleOn('facts')) {
      const seen = await listFactsSeen();
      fact = pickFact(FACTS, seen, new Date(), {
        ...(themeForContext({ isNight, category }) ? { theme: themeForContext({ isNight, category })! } : {}),
      });
      if (fact) await markFactSeen(fact.id);
    }

    const count = await openCountToday(packageName);
    const id = await insertPause({
      package: packageName,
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

  async resolve(outcome, extra) {
    const active = get().active;
    if (!active) return;

    await updatePauseOutcome(active.id, {
      outcome,
      ...(extra?.need ? { need: extra.need } : {}),
      ...(extra?.alternative ? { alternative: extra.alternative } : {}),
      ...(extra?.intentionMin ? { intentionMin: extra.intentionMin } : {}),
    });

    // Opening starts a grace window, so the user is not paused again at once.
    if (outcome === 'opened' || outcome === 'intention') {
      const until = graceUntil(new Date(), extra?.intentionMin);
      // A website's grace is its own: opening reddit.com for 5 minutes does not
      // open every other blocked site in that browser.
      set({ grace: { ...get().grace, [graceKey(active.packageName, active.site)]: until.getTime() } });
      await savePauseWindows({ grace: get().grace, unlocked: get().unlocked });
    }
    // "Open anyway" into a scroll app: time there now counts towards a nudge.
    // An intention has its own check-in when its minutes are up.
    if (outcome === 'opened' && active.category === 'scroll' && !active.site) {
      void startNudgeSession(active.packageName, active.appLabel);
    }
    // Either way, a long unbroken stretch from here meets the Doomscroll limit.
    if ((outcome === 'opened' || outcome === 'intention') && active.category === 'scroll' && !active.site) {
      void doomscrollStart(active.packageName, active.appLabel);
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

  graceUntilFor(packageName) {
    const until = get().grace[packageName];
    return until ? new Date(until) : null;
  },

  grantUnlock(packageName, until) {
    set({ unlocked: { ...get().unlocked, [packageName]: until.getTime() } });
    // Told to the native side too, which decides while ScreenLimit is not running.
    void PauseLoopNative.setQuietUntil(packageName, until).catch(() => undefined);
    return savePauseWindows({ grace: get().grace, unlocked: get().unlocked });
  },

  async endGrace(packageNames) {
    const ending = new Set(packageNames);
    const keep = (map: Record<string, number>) => Object.fromEntries(Object.entries(map).filter(([k]) => !ending.has(k)));
    set({ grace: keep(get().grace) });
    for (const p of ending) void PauseLoopNative.setQuietUntil(p, new Date(0)).catch(() => undefined);
    // Not savePauseWindows: that keeps the longest of what is saved and what is in memory.
    const now = Date.now();
    const saved = await loadPauseWindows();
    await setSetting('pauseWindows', {
      grace: unexpired(keep(merged(saved.grace, get().grace)), now),
      unlocked: unexpired(merged(saved.unlocked, get().unlocked), now),
    });
  },

  grantGrace(packageName, until) {
    const current = get().grace[packageName] ?? 0;
    set({ grace: { ...get().grace, [packageName]: Math.max(current, until.getTime()) } });
    void PauseLoopNative.setQuietUntil(packageName, new Date(Math.max(current, until.getTime()))).catch(() => undefined);
    return savePauseWindows({ grace: get().grace, unlocked: get().unlocked });
  },

  unlockedUntilFor(packageName) {
    const until = get().unlocked[packageName];
    return until ? new Date(until) : null;
  },

  clear() {
    set({ active: null });
  },
}));
