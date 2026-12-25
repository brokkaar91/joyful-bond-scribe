import React, { useMemo, useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';

import { HomeScreenPicture, OnboardingStep } from '@/components';
import { DEAL_DEFAULT } from '@/config/trial';
import { appName } from '@/lib/appName';
import { STEP } from '@/lib/onboardingSteps';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { useTheme } from '@/theme';
import { tr } from '@/i18n';
import { addWidget } from '@/widgets/pin';
import { MAIN_WIDGET } from '@/widgets/timeLeftState';
import { TimeLeftPicture } from '@/widgets/WidgetPicture';

/**
 * NO12d — the widget gets its own step (Geoff, 2026-12-24): the real widget
 * with the limits just set, on a home screen with the person's own apps. One
 * tap asks Android to place it, in its own dialog. "Not now" always works, and
 * the step is skipped where there is nothing to show (src/app/onboarding/shield.tsx).
 */
export default function WidgetStep() {
  const { c, t } = useTheme();
  const rows = useUsage((s) => s.apps);
  const usual = useSettings((s) => s.baseline?.perAppDailyMinutes);
  const [asked, setAsked] = useState(false);

  const apps = useMemo(
    () =>
      rows
        .filter((a) => a.selected)
        .sort((a, b) => (usual?.[b.package] ?? 0) - (usual?.[a.package] ?? 0))
        .map((a) => ({ pkg: a.package, label: appName(a.package, a.label) })),
    [rows, usual],
  );

  const next = () => router.push('/onboarding/done');
  const place = () => {
    setAsked(true);
    void addWidget(MAIN_WIDGET);
  };

  return (
    <OnboardingStep
      step={STEP.widget}
      title={DEAL_DEFAULT ? tr('Put your times on your home screen') : tr('Put your time on your home screen')}
      subtitle={DEAL_DEFAULT ? tr('See at a glance how often each app is still okay today. And close them all for a while with one tap.') : tr('See at a glance how much time each app has left. And start Focus with one tap.')}
      ctaLabel={asked ? tr('Continue') : tr('Put it on my home screen')}
      onContinue={asked ? next : place}
      skipLabel={asked ? tr('Try again') : tr('Not now')}
      onSkip={asked ? place : next}
    >
      <HomeScreenPicture apps={apps}>{(width) => <TimeLeftPicture width={width} />}</HomeScreenPicture>
      <Text style={[t.caption, { textAlign: 'center', color: c.textSecondary }]}>
        {asked
          ? tr('Is it there? Hold it to move it or to make it bigger.')
          : DEAL_DEFAULT
            ? tr('Purple is what you have left. Gray: used up for today.')
            : tr('Green: plenty of time. Amber: almost up. Gray: used up for today.')}
      </Text>
    </OnboardingStep>
  );
}
