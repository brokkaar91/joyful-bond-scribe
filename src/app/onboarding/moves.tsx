import React from 'react';
import { router } from 'expo-router';

import { OnboardingStep, useIntro } from '@/components';
import HowItGoes from '@/deal/HowItGoes';
import { appName } from '@/lib/appName';
import { STEP } from '@/lib/onboardingSteps';
import { firstWithPicture, useAppIcons } from '@/store/icons';
import { useMeasured } from '@/store/onboarding';
import { tr } from '@/i18n';

/** How it goes, in four pictures, about the person's own top app. */
export default function MovesStep() {
  const { icons, labels } = useAppIcons();
  const measured = useMeasured();
  const play = useIntro();
  const pkg = firstWithPicture(measured?.top ?? [], icons)?.pkg ?? 'com.zhiliaoapp.musically';
  return (
    <OnboardingStep step={STEP.moves} title={tr('This is how you play')} ctaLabel={tr('Choose my apps')} onContinue={() => router.push('/onboarding/apps')}>
      <HowItGoes play={play} app={appName(pkg, labels[pkg])} />
    </OnboardingStep>
  );
}
