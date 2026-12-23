import React, { useMemo, useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';

import { AppTimers as AppTimersEditor, GlassCard, OnboardingStep, YearsGrid, useNeedsUsageAccess } from '@/components';
import { PROJECTION_END_AGE } from '@/config/constants';
import { IPHONE } from '@/config/phone';
import { timeBackFromTimers, timersFor, timersTotal, type AppTimers } from '@/lib/appTimers';
import { appName } from '@/lib/appName';
import { formatDuration } from '@/lib/format';
import { STEP } from '@/lib/onboardingSteps';
import { formatYears, yearsLost } from '@/lib/years';
import { useMeasured } from '@/store/onboarding';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * O3 — App limit (Geoff, 2026-09-29: design GM1). Every app chosen on the
 * previous step gets a limit a bit under its usual; above them, the time back
 * a week they add up to, so Today's "time back" means something from day one.
 */
export default function TimersStep() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const usage = useUsage();
  const measured = useMeasured();
  // An iPhone that keeps the minutes to itself gives nothing to compare a limit with.
  const unknown = useNeedsUsageAccess() && IPHONE;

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
    router.push('/onboarding/evenings');
  }

  const back = timeBackFromTimers(timers, usual, settings.age);
  const weekly = back.weekly;
  // NO8: the years from the step before, turning back to mint as the timers are set.
  // The same number the years step showed, so the squares match.
  const phoneDaily = measured?.daily ?? baseline?.phoneDailyMinutes ?? 0;
  const phoneYears = yearsLost(phoneDaily / 60, settings.age);

  return (
    <OnboardingStep
      step={STEP.timers}
      title={unknown ? tr('Give each app its own limit') : tr('Give each app its own limit. See what you win.')}
      subtitle={
        sorted.length === 0
          ? tr('No apps chosen, so there is nothing to limit yet. You can do this any time in Settings.')
          : unknown
            ? tr('How many minutes a day would you like? Tap − or + to change it, or ✕ for an app you don’t want a limit on.')
            : tr('Each limit is a bit under what you use now. Tap − or + to change it, or ✕ for an app you don’t want a limit on.')
      }
      ctaLabel={
        sorted.length === 0
          ? tr('Continue')
          : back.yearsBy80 >= 0.1 && phoneYears > 0
          ? tr('Win back {years} years', { years: formatYears(back.yearsBy80) })
          : weekly > 0
            ? tr('Win back {time} a week', { time: formatDuration(weekly) })
            : tr('Set these limits')
      }
      onContinue={() => void save()}
      footnote={sorted.length === 0 ? undefined : tr('At 80% of an app’s time you get a heads-up. When it’s up, that app gets a longer pause, never a lock. Change your App limits any time in Settings.')}
    >
      {sorted.length > 0 ? (
        <AppTimersEditor apps={sorted} usual={usual} timers={timers} age={settings.age} onChange={setEdits} onRemove={(pkg) => void usage.toggleApp(pkg)} />
      ) : null}
      {phoneYears > 0 && back.yearsBy80 > 0 ? (
        <GlassCard style={{ gap: 12, borderColor: 'rgba(110,231,183,0.4)' }}>
          <Text style={[t.label, { color: c.accent }]}>{tr('Back to you')}</Text>
          <Text style={[t.display, { fontSize: 30, lineHeight: 34, color: c.accent }]}>{tr('+{years} years', { years: formatYears(back.yearsBy80) })}</Text>
          <YearsGrid total={Math.max(1, PROJECTION_END_AGE - settings.age)} amber={phoneYears} mint={back.yearsBy80} delay={0} />
          <Text style={[t.caption, { color: c.textMuted }]}>{tr('A goal, not a promise. After your first full day you see what really came back.')}</Text>
        </GlassCard>
      ) : null}
    </OnboardingStep>
  );
}
