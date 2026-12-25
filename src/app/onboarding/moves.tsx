import React from 'react';
import { router } from 'expo-router';

import { OnboardingStep, ThreeMoves, useIntro } from '@/components';
import { DEAL_DEFAULT } from '@/config/trial';
import DealMoves from '@/deal/DealMoves';
import { appName } from '@/lib/appName';
import { STEP } from '@/lib/onboardingSteps';
import { firstWithPicture, useAppIcons } from '@/store/icons';
import { useMeasured } from '@/store/onboarding';
import { tr } from '@/i18n';

/**
 * NO6 — how it helps, in three moves on one screen: a pause, a block (over the
 * person's own top app) and time back.
 */
export default function MovesStep() {
  const { icons, labels } = useAppIcons();
  const measured = useMeasured();
  const play = useIntro();
  const pkg = firstWithPicture(measured?.top ?? [], icons)?.pkg ?? 'com.zhiliaoapp.musically';
  return (
    <OnboardingStep step={STEP.moves} title={tr('How ScreenLimit helps')} ctaLabel={tr('Set it up for me')} onContinue={() => router.push('/onboarding/apps')}>
      {DEAL_DEFAULT ? <DealMoves play={play} app={appName(pkg, labels[pkg])} /> : <ThreeMoves play={play} top={{ pkg, label: appName(pkg, labels[pkg]) }} />}
    </OnboardingStep>
  );
}
