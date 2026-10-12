import { create } from 'zustand';

import {
  deleteDeepPauseSchedule,
  getSetting,
  listDeepPauseSchedules,
  saveDeepPauseSchedule,
  setSetting,
} from '@/db/repositories';
import { startOfDay } from '@/lib/day';
import { isLighter, pactSchedule, pactTimers, PACT_ID, type Pact } from '@/lib/pact';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

/** A lighter pact waits until the start of `from` (tomorrow), so a weak moment can't loosen it. */
type Pending = { pact: Pact | null; from: number };

type PactState = {
  pact: Pact | null;
  pending: Pending | null;
  loaded: boolean;
  load: () => Promise<void>;
  /**
   * Put a waiting change into effect once its day has come. Called on every
   * app switch, so a pact that was ended yesterday no longer blocks tonight
   * even if ScreenLimit itself was not opened. Free when nothing waits.
   */
  settle: () => Promise<void>;
  /** Sign a pact: save it and turn it into timers and the evening block, now. */
  sign: (pact: Pact) => Promise<void>;
  /** Change it later: firmer works now, lighter starts tomorrow. Returns when it takes effect. */
  change: (next: Pact) => Promise<'now' | number>;
  /** End the pact; like any lighter change it takes effect tomorrow. */
  end: () => Promise<number>;
  cancelPending: () => Promise<void>;
};

/**
 * Turn a pact into the settings that hold it (PA1): app timers that add up to
 * its limit, and an every-day evening block. A strict flag the person set on
 * the pact's block themselves (Strict mode) is kept.
 */
async function apply(pact: Pact): Promise<void> {
  const settings = useSettings.getState();
  const usual = settings.baseline?.perAppDailyMinutes ?? {};
  const timers = { ...settings.appTimers, ...pactTimers(pact, usual) };
  await settings.setAppTimers(timers);
  await useUsage.getState().saveBudget(useSettings.getState().budgetMin);
  const schedule = pactSchedule(pact);
  if (schedule) {
    const existing = (await listDeepPauseSchedules()).find((s) => s.id === PACT_ID);
    await saveDeepPauseSchedule({ ...schedule, unbreakable: existing?.unbreakable ?? false });
    if (!settings.isModuleOn('deep')) await settings.setModule('deep', true);
  } else {
    await deleteDeepPauseSchedule(PACT_ID);
  }
  await syncNativeWatchLists().catch(() => undefined);
}

export const usePact = create<PactState>((set, get) => ({
  pact: null,
  pending: null,
  loaded: false,

  async load() {
    const [pact, pending] = await Promise.all([
      getSetting<Pact | null>('pact', null),
      getSetting<Pending | null>('pactPending', null),
    ]);
    set({ pact, pending, loaded: true });
    await get().settle();
  },

  async settle() {
    if (!get().loaded) return get().load();
    const pending = get().pending;
    if (!pending || pending.from > Date.now()) return;
    set({ pact: pending.pact, pending: null });
    await setSetting('pact', pending.pact);
    await setSetting('pactPending', null);
    if (pending.pact) await apply(pending.pact);
    else await removeBlock();
  },

  async sign(pact) {
    set({ pact, pending: null });
    await Promise.all([setSetting('pact', pact), setSetting('pactPending', null)]);
    await apply(pact);
  },

  async change(next) {
    const current = get().pact;
    if (current && isLighter(current, next)) return wait(next);
    await get().sign({ ...next, signedAt: current?.signedAt ?? next.signedAt });
    return 'now';
  },

  async end() {
    return wait(null);
  },

  async cancelPending() {
    set({ pending: null });
    await setSetting('pactPending', null);
  },
}));

async function wait(next: Pact | null): Promise<number> {
  const tomorrow = startOfDay(new Date());
  tomorrow.setDate(tomorrow.getDate() + 1);
  const pending = { pact: next, from: tomorrow.getTime() };
  usePact.setState({ pending });
  await setSetting('pactPending', pending);
  return pending.from;
}

async function removeBlock(): Promise<void> {
  await deleteDeepPauseSchedule(PACT_ID);
  await syncNativeWatchLists().catch(() => undefined);
}
