import React, { useMemo, useState } from 'react';
import { router } from 'expo-router';

import { AppTimers as AppTimersEditor, OnboardingStep } from '@/components';
import { timeBackFromTimers, timersFor, timersTotal, type AppTimers } from '@/lib/appTimers';
import { appName } from '@/lib/appName';
import { formatDuration } from '@/lib/format';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { tr } from '@/i18n';

/**
 * O3 — App timers (Geoff, 2026-09-29: design GM1). Every app chosen on the
 * previous step gets a timer a bit under its usual; above them, the time back
 * a week they add up to, so Today's "time back" means something from day one.
 */
export default function TimersStep() {
  const settings = useSettings();
  const usage = useUsage();

  const apps = useMemo(
    () =>
      usage.apps
        .filter((a) => a.selected && a.category === 'scroll')
        .map((a) => ({ packageName: a.package, label: appName(a.package, a.label) })),
    [usage.apps],
  );
  const baseline = settings.baseline;
  const usual = useMemo(() => baseline?.perAppDailyMinutes ?? {}, [baseline]);
  // Most-used first, the way the apps step listed them.
  const sorted = useMemo(() => [...apps].sort((a, b) => (usual[b.packageName] ?? 0) - (usual[a.packageName] ?? 0)), [apps, usual]);
  // What the user changed here, over suggestions (or timers set before) for every chosen app.
  const [edits, setEdits] = useState<AppTimers>({});
  const timers = timersFor(sorted.map((a) => a.packageName), usual, { ...settings.appTimers, ...edits });

  async function save() {
    await settings.setAppTimers(timers);
    await usage.saveBudget(timersTotal(timers));
    router.push('/onboarding/pact');
  }

  const weekly = timeBackFromTimers(timers, usual, settings.age).weekly;

  return (
    <OnboardingStep
      step={3}
      title={tr('Set a timer per app. See what you win.')}
      subtitle={tr('Each timer is a bit under what you use now. Tap − or + to change it.')}
      ctaLabel={weekly > 0 ? tr('Win back {time} a week', { time: formatDuration(weekly) }) : tr('Set these timers')}
      onContinue={() => void save()}
      ctaDisabled={sorted.length === 0}
      footnote={tr('At 80% of an app’s time you get a heads-up. When it’s up, that app gets a longer pause, never a lock. Change your timers any time in Settings.')}
    >
      <AppTimersEditor apps={sorted} usual={usual} timers={timers} age={settings.age} onChange={setEdits} />
    </OnboardingStep>
  );
}
