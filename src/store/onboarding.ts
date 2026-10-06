import { useEffect } from 'react';
import { create } from 'zustand';

import { AI_PACKAGES, isNeverPaused } from '@/data/apps';
import { groupFor, type AppGroupKey } from '@/lib/appGroups';
import type { LateNight } from '@/lib/lastNight';
import { averageDaily, perPackageDaily } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { useSettings } from '@/store/settings';

const OWN_PACKAGE = 'com.getscreenlimit.app';

/** Groups whose apps pull: not messaging, not AI (Think first has its own step), not tools. */
const PULL_GROUPS: AppGroupKey[] = ['social', 'video', 'games', 'shopping', 'news', 'browsers'];
const pulls = (pkg: string) => !isNeverPaused(pkg) && pkg !== OWN_PACKAGE && PULL_GROUPS.includes(groupFor(pkg));

export type MeasuredApp = { pkg: string; minutes: number; opensYesterday: number };

/**
 * What the onboarding shows about this phone (NO3–NO11), read once from
 * Android's own log after usage access is given. Never estimated: without
 * access there is nothing here, and those screens are skipped.
 */
export type Measured = {
  /** Phone, minutes a day, over the complete days that had any use. */
  daily: number;
  days: number;
  perApp: Record<string, number>;
  /** The apps that pull hardest (not AI, not calls or maps), most-used first. */
  top: MeasuredApp[];
  /** Last night's latest pull app after 23:00, if any. */
  lastNight: LateNight | null;
  /** The AI app opened most yesterday, if any. */
  aiYesterday: { pkg: string; opens: number } | null;
};

type OnboardingState = {
  measured: Measured | null;
  measuring: boolean;
  /** Read the phone's last 7 complete days (once), and keep them as the "before" baseline. */
  measure: () => Promise<Measured | null>;
};

export const useOnboarding = create<OnboardingState>((set, get) => ({
  measured: null,
  measuring: false,

  async measure() {
    const known = get().measured;
    if (known) return known;
    set({ measuring: true });
    try {
      const days = await systemUsage.completeDays(7);
      const phone = averageDaily(days);
      const perApp = perPackageDaily(days);
      const yesterday = days[days.length - 1];
      const opens = yesterday?.opens ?? {};
      const top = Object.entries(perApp)
        .filter(([pkg, minutes]) => pulls(pkg) && minutes > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([pkg, minutes]) => ({ pkg, minutes, opensYesterday: opens[pkg] ?? 0 }));
      const ai = Object.keys(AI_PACKAGES)
        .map((pkg) => ({ pkg, opens: opens[pkg] ?? 0 }))
        .sort((a, b) => b.opens - a.opens)[0];
      const lastNight = await systemUsage.lastNightUse(pulls).catch(() => null);
      const measured: Measured = {
        daily: phone.minutes,
        days: phone.days,
        perApp,
        top,
        lastNight,
        aiYesterday: ai && ai.opens > 0 ? ai : null,
      };
      // "Before ScreenLimit": kept once measured; only replaced if the first
      // attempt had nothing (usage access came later).
      const settings = useSettings.getState();
      if (!settings.baseline || settings.baseline.daysMeasured === 0) {
        await settings.setBaseline({ capturedAt: Date.now(), phoneDailyMinutes: phone.minutes, perAppDailyMinutes: perApp, daysMeasured: phone.days });
      }
      set({ measured, measuring: false });
      return measured;
    } catch {
      set({ measuring: false });
      return null;
    }
  },
}));

/** The measured numbers, read once if they are not in yet (a screen opened straight after a restart). */
export function useMeasured(): Measured | null {
  const measured = useOnboarding((s) => s.measured);
  const measuring = useOnboarding((s) => s.measuring);
  useEffect(() => {
    if (!measured && !measuring) void useOnboarding.getState().measure();
  }, [measured, measuring]);
  return measured;
}
