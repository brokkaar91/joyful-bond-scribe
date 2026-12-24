import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';

import { AppleAppsStep, OnboardingStep, RankedAppList } from '@/components';
import { categoryFor, isNeverPaused, SCROLL_PACKAGES } from '@/data/apps';
import { listApps, upsertApp } from '@/db/repositories';
import { groupFor, PULL_GROUPS } from '@/lib/appGroups';
import { preselect, type RankedApp } from '@/lib/appRanking';
import { averageDaily, perPackageDaily } from '@/lib/usage';
import { PauseLoopNative, type InstalledApp } from '@/native/PauseLoopNative';
import { usePicksInAppleList } from '@/services/appPicker';
import * as systemUsage from '@/services/usage';
import { useSettings, type Baseline } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { FREE_APPS } from '@/lib/premium';
import { usePremium } from '@/store/premium';
import { useTheme } from '@/theme';
import { STEP } from '@/lib/onboardingSteps';
import { tr, trCount } from '@/i18n';

type Candidate = InstalledApp & RankedApp;

const OWN_PACKAGE = 'com.getscreenlimit.app';

export default function Apps() {
  return usePicksInAppleList() ? <AppleAppsStep /> : <AppsByTime />;
}

/**
 * O2 — Apps (Geoff, 2026-10-13: design AK4). One list by time, from the
 * launcher-intent <queries> block with real icons and the phone's own 7-day
 * average: the apps that pull most on top, the three biggest switched on, the
 * rest folded away (src/lib/appRanking.ts). AI apps are not here. Each chosen
 * app gets a timer on the next step (GM1).
 */
function AppsByTime() {
  const { c, t } = useTheme();
  const entitled = usePremium((st) => st.entitled);
  const existingBaseline = useSettings((s) => s.baseline);
  const setBaseline = useSettings((s) => s.setBaseline);
  const refresh = useUsage((s) => s.refresh);

  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [measured, setMeasured] = useState<Baseline | null>(null);

  useEffect(() => {
    void (async () => {
      // The 7 COMPLETE days before today, from Android's own usage log. A
      // half-finished today would drag every average down.
      // Whatever cannot be read comes back empty: this step must always open.
      const [installed, days, stored] = await Promise.all([
        PauseLoopNative.getInstalledApps().catch(() => []),
        systemUsage.completeDays(7).catch(() => []),
        listApps().catch(() => []),
      ]);
      const perApp = perPackageDaily(days);
      const phone = averageDaily(days);
      setMeasured({
        capturedAt: Date.now(),
        phoneDailyMinutes: phone.minutes,
        perAppDailyMinutes: perApp,
        daysMeasured: phone.days,
      });

      // Every app on the phone that can pull someone in: not AI (next step),
      // not ScreenLimit, not the phone's own dialer, messages or maps.
      const rows: Candidate[] = installed
        .filter((a) => categoryFor(a.packageName) !== 'ai')
        .filter((a) => !isNeverPaused(a.packageName) && a.packageName !== OWN_PACKAGE)
        .map((app) => ({
          ...app,
          dailyMinutes: perApp[app.packageName] ?? 0,
          known: app.packageName in SCROLL_PACKAGES,
          // Chat, e-mail and calls never pull here (Geoff, 2026-10-09: "WhatsApp wil ik
          // helemaal niet op beperken, Gmail ook niet"); they stay one tap away.
          pulls: PULL_GROUPS.includes(groupFor(app.packageName, app.category)),
        }));

      // Nothing installed could be read: the apps we know about, so the screen is never empty.
      const list: Candidate[] =
        rows.length > 0
          ? rows
          : Object.entries(SCROLL_PACKAGES)
              .slice(0, 6)
              .map(([packageName, label]) => ({ packageName, label, iconBase64: null, dailyMinutes: 0, known: true, pulls: true }));

      setCandidates(list);
      // Back on this step: what was chosen before, not our suggestion again.
      const before = stored.filter((a) => a.selected && a.category === 'scroll').map((a) => a.package);
      // An app without a name (an iPhone can keep it to itself) could be a bank: never our suggestion.
      setSelected(stored.length > 0 ? new Set(before) : preselect(list.filter((a) => a.label)));
      setLoading(false);
    })();
  }, []);

  function toggle(packageName: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(packageName)) next.delete(packageName);
      else next.add(packageName);
      return next;
    });
  }

  async function save() {
    // Only what the user chose, plus the known scrollers they left off: every
    // other app on the phone stays under "More apps on your phone" in Settings
    // rather than filling the list with the calculator and the camera.
    // An app chosen earlier and switched off now is stored as off, too.
    const stored = new Set((await listApps()).map((a) => a.package));
    for (const a of candidates.filter((c) => selected.has(c.packageName) || c.known || stored.has(c.packageName))) {
      await upsertApp({
        package: a.packageName,
        label: a.label,
        category: 'scroll',
        selected: selected.has(a.packageName),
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
      title={tr('Your apps, by time')}
      subtitle={
        loading
          ? tr('Reading your own screen-time data…')
          : measured && measured.daysMeasured > 0
            ? trCount(
                measured.daysMeasured,
                'Your last day. The biggest ones are switched on; switch any of them.',
                'Your last {n} days. The biggest ones are switched on; switch any of them.',
              )
            : tr('Switch on the apps that pull you in. ScreenLimit measures from today.')
      }
      onContinue={() => void save()}
      ctaDisabled={loading}
    >
      {loading ? null : <RankedAppList apps={candidates} selected={selected} onToggle={toggle} />}

      {!entitled && selected.size > FREE_APPS ? (
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {tr('One app is free, for as long as you like. Premium pauses them all, and its first month is free.')}
        </Text>
      ) : null}
    </OnboardingStep>
  );
}
