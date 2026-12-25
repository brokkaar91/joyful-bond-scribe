import { useEffect } from 'react';
import { create } from 'zustand';

import { isScreenLimit } from '@/config/trial';
import { AI_PACKAGES, isNeverPaused } from '@/data/apps';
import { groupFor, PULL_GROUPS } from '@/lib/appGroups';
import type { LateNight } from '@/lib/lastNight';
import { averageDaily, perPackageDaily } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { useAppIcons } from '@/store/icons';
import { usePermissions } from '@/store/permissions';
import { useSettings } from '@/store/settings';

const pulls = (pkg: string) => !isNeverPaused(pkg) && !isScreenLimit(pkg) && PULL_GROUPS.includes(groupFor(pkg));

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
  /** Usage access was on when this was read, so an empty result is real. */
  withAccess: boolean;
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
    // An empty measurement (read before usage access was given) is not kept:
    // measure again, so the numbers appear as soon as access is on.
    const known = get().measured;
    if (known && known.days > 0) return known;
    set({ measuring: true });
    try {
      const withAccess = usePermissions.getState().usageStats;
      let days = await systemUsage.completeDays(7);
      // Right after access is given, Android can take a moment: one more try.
      if (withAccess && averageDaily(days).days === 0) {
        await new Promise((r) => setTimeout(r, 1200));
        systemUsage.clearUsageCache();
        days = await systemUsage.completeDays(7);
      }
      const phone = averageDaily(days);
      const perApp = perPackageDaily(days);
      const yesterday = days[days.length - 1];
      const opens = yesterday?.opens ?? {};
      // An app that was removed since is still in Android's log, but there is nothing left to pause.
      await useAppIcons.getState().load().catch(() => undefined);
      const { labels, loaded } = useAppIcons.getState();
      const onPhone = (pkg: string) => !loaded || Object.keys(labels).length === 0 || pkg in labels;
      const top = Object.entries(perApp)
        .filter(([pkg, minutes]) => pulls(pkg) && onPhone(pkg) && minutes > 0)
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
        withAccess,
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
      // Nothing could be read. Known as "nothing", so the steps that need it are
      // skipped instead of staying blank; usage access given later measures again.
      const nothing: Measured = { daily: 0, days: 0, perApp: {}, top: [], lastNight: null, aiYesterday: null, withAccess: usePermissions.getState().usageStats };
      set({ measured: nothing, measuring: false });
      return nothing;
    }
  },
}));

/** The measured numbers, read once if they are not in yet (a screen opened straight after a restart). */
export function useMeasured(): Measured | null {
  const measured = useOnboarding((s) => s.measured);
  const measuring = useOnboarding((s) => s.measuring);
  const access = usePermissions((s) => s.usageStats);
  useEffect(() => {
    // Not read yet, or read empty before usage access was given: read (again).
    const stale = !measured || (measured.days === 0 && access && !measured.withAccess);
    if (stale && !measuring) void useOnboarding.getState().measure();
  }, [measured, measuring, access]);
  return measured;
}
