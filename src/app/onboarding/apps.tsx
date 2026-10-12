import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';

import { AppPicker, OnboardingStep } from '@/components';
import { categoryFor, isNeverPaused, SCROLL_PACKAGES } from '@/data/apps';
import { upsertApp } from '@/db/repositories';
import { groupFor, PULL_GROUPS } from '@/lib/appGroups';
import { averageDaily, perPackageDaily } from '@/lib/usage';
import { PauseLoopNative, type InstalledApp } from '@/native/PauseLoopNative';
import * as systemUsage from '@/services/usage';
import { useSettings, type Baseline } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { FREE_LIMITS } from '@/lib/premium';
import { usePremium } from '@/store/premium';
import { useTheme } from '@/theme';
import { STEP } from '@/lib/onboardingSteps';
import { tr, trCount } from '@/i18n';

type Candidate = InstalledApp & { dailyMinutes: number; selected: boolean };

const OWN_PACKAGE = 'com.getscreenlimit.app';

/**
 * O2 — Apps. AI apps are not in this list while Think first gives them a
 * step of their own (src/data/apps.ts categoryFor).
 *
 * The list comes from the launcher-intent <queries> block, with real icons and
 * the phone's own 7-day average. Top scrollers and AI apps are preselected, and
 * each chosen app gets a timer on the next step (GM1).
 */
export default function Apps() {
  const { c, t } = useTheme();
  const entitled = usePremium((st) => st.entitled);
  const existingBaseline = useSettings((s) => s.baseline);
  const setBaseline = useSettings((s) => s.setBaseline);
  const refresh = useUsage((s) => s.refresh);

  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [measured, setMeasured] = useState<Baseline | null>(null);

  useEffect(() => {
    void (async () => {
      // The 7 COMPLETE days before today, from Android's own usage log. A
      // half-finished today would drag every average down.
      const [installed, days] = await Promise.all([
        PauseLoopNative.getInstalledApps(),
        systemUsage.completeDays(7),
      ]);
      const perApp = perPackageDaily(days);
      const phone = averageDaily(days);
      setMeasured({
        capturedAt: Date.now(),
        phoneDailyMinutes: phone.minutes,
        perAppDailyMinutes: perApp,
        daysMeasured: phone.days,
      });

      const measuredAny = Object.keys(perApp).length > 0;
      // Every app on the phone that can pull someone in: not AI (its own step, when on),
      // not ScreenLimit, not the phone's own dialer, messages or maps.
      const rows: Candidate[] = installed
        .filter((a) => categoryFor(a.packageName) !== 'ai')
        .filter((a) => !isNeverPaused(a.packageName) && a.packageName !== OWN_PACKAGE)
        .map((app) => {
          const dailyMinutes = perApp[app.packageName] ?? 0;
          const known = app.packageName in SCROLL_PACKAGES;
          // With usage data: the known scrollers they really use, and any app
          // that takes an hour a day. Without it: the known scrollers.
          // Chat and e-mail are never ticked for you (Geoff, 2026-10-09: "WhatsApp wil ik
          // helemaal niet op beperken, Gmail ook niet"); they stay one tap away.
          const pulls = PULL_GROUPS.includes(groupFor(app.packageName, app.category));
          const selected = measuredAny ? (known && dailyMinutes > 0) || (dailyMinutes >= 60 && pulls) : known;
          return { ...app, dailyMinutes, selected };
        })
        .sort(
          (a, b) =>
            b.dailyMinutes - a.dailyMinutes ||
            Number(b.packageName in SCROLL_PACKAGES) - Number(a.packageName in SCROLL_PACKAGES) ||
            a.label.localeCompare(b.label),
        );

      // Nothing measured yet (a fresh phone, or usage access not granted):
      // fall back to the apps we know about so the screen is never empty.
      const fallback: Candidate[] =
        rows.length > 0
          ? rows
          : Object.entries(SCROLL_PACKAGES)
              .slice(0, 6)
              .map(([packageName, label]) => ({
                packageName,
                label,
                iconBase64: null,
                dailyMinutes: 0,
                selected: true,
              }));

      setCandidates(fallback);
      setLoading(false);
    })();
  }, []);

  function toggle(packageName: string) {
    setCandidates((prev) =>
      prev.map((a) => (a.packageName === packageName ? { ...a, selected: !a.selected } : a)),
    );
  }

  async function save() {
    // Only what the user chose, plus the known scrollers they left off: every
    // other app on the phone stays under "More apps on your phone" in Settings
    // rather than filling the list with the calculator and the camera.
    for (const a of candidates.filter((c) => c.selected || c.packageName in SCROLL_PACKAGES)) {
      await upsertApp({
        package: a.packageName,
        label: a.label,
        category: 'scroll',
        selected: a.selected,
      });
    }
    // The baseline is "before ScreenLimit". It is kept once measured; it is only
    // replaced if the first attempt had nothing to measure (usage access was
    // not granted yet), so a later return to this screen cannot move it.
    if (measured && (!existingBaseline || existingBaseline.daysMeasured === 0)) {
      await setBaseline(measured);
    }
    await refresh();
    router.push('/onboarding/timers');
  }


  return (
    <OnboardingStep
      step={STEP.apps}
      title={tr('We picked the ones that pull hardest')}
      subtitle={
        loading
          ? tr('Reading your own screen-time data…')
          : measured && measured.daysMeasured > 0
            ? trCount(
                measured.daysMeasured,
                'From your own last day. Tap to change.',
                'From your own last {n} days. Tap to change.',
              )
            : tr('Pick the apps that pull you in. ScreenLimit measures from today.')
      }
      onContinue={() => void save()}
      ctaDisabled={loading}
    >
      <AppPicker
        apps={candidates}
        selected={new Set(candidates.filter((x) => x.selected).map((x) => x.packageName))}
        onToggle={(app) => toggle(app.packageName)}
        onToggleGroup={(apps, on) => {
          const keys = new Set(apps.map((x) => x.packageName));
          setCandidates((prev) => prev.map((x) => (keys.has(x.packageName) ? { ...x, selected: on } : x)));
        }}
        minutes={Object.fromEntries(candidates.map((x) => [x.packageName, x.dailyMinutes]))}
        minutesSuffix={tr('a day')}
      />

      {!entitled && candidates.filter((x) => x.selected).length > FREE_LIMITS.scrollApps ? (
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {tr('The free version pauses your {apps} most-used apps. The 7-day challenge, next, lets you try all of them.', { apps: FREE_LIMITS.scrollApps })}
        </Text>
      ) : null}
    </OnboardingStep>
  );
}
