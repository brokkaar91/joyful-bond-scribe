import React from 'react';
import { router } from 'expo-router';

import { OnboardingStep, ThreeMoves } from '@/components';
import { appName } from '@/lib/appName';
import { STEP } from '@/lib/onboardingSteps';
import { useAppIcons } from '@/store/icons';
import { useMeasured } from '@/store/onboarding';
import { tr } from '@/i18n';

/**
 * NO6 — how it helps, in three moves, as a short story that advances by
 * itself every 4 seconds (or with a tap): a pause, a block (the shield closing
 * over the person's own top app), and time back.
 */
export default function MovesStep() {
  const labels = useAppIcons((s) => s.labels);
  const measured = useMeasured();
  const pkg = measured?.top[0]?.pkg ?? 'com.zhiliaoapp.musically';
  return (
    <OnboardingStep step={STEP.moves} title={tr('How ScreenLimit helps')} ctaLabel={tr('Set it up for me')} onContinue={() => router.push('/onboarding/apps')}>
      <ThreeMoves topPkg={pkg} topLabel={appName(pkg, labels[pkg])} />
    </OnboardingStep>
  );
}
