import React, { useState } from 'react';
import { router } from 'expo-router';

import { AccessibilityFacts, ConsentCheck, OnboardingStep, RestrictedSettingsHelp } from '@/components';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { tr } from '@/i18n';

/**
 * O3a — the Google Play prominent disclosure for the AccessibilityService
 * (the text itself lives in components/AccessibilityDisclosure.tsx).
 * `isAccessibilityTool` is not set: we are not an accessibility tool and do
 * not claim to be one.
 */
export default function AccessibilityDisclosure() {
  const [checked, setChecked] = useState(false);

  return (
    <OnboardingStep
      step={4}
      title={tr('How ScreenLimit knows when you open an app')}
      subtitle={tr("For this we use Android's Accessibility Service. Here's what that means:")}
      ctaLabel={checked ? tr('Open settings') : tr('Tick the box first')}
      ctaDisabled={!checked}
      onContinue={() => {
        void PauseLoopNative.openAccessibilitySettings();
        router.push('/onboarding/permissions');
      }}
      skipLabel={tr('Not now (blocks may come a little later)')}
      onSkip={() => router.push('/onboarding/permissions')}
    >
      <AccessibilityFacts />
      <ConsentCheck checked={checked} onChange={setChecked} />
      <RestrictedSettingsHelp />
    </OnboardingStep>
  );
}
