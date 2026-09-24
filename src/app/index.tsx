import React, { useState } from 'react';
import { Redirect, type Href } from 'expo-router';

import { takeRelaunchTarget, useSettings } from '@/store/settings';

/**
 * First launch goes to onboarding; after that, straight to Today. After a
 * language change the screens are rebuilt, and this returns to Settings.
 */
export default function Index() {
  const { loaded, onboardingDone } = useSettings();
  const [relaunch] = useState(takeRelaunchTarget);
  if (!loaded) return null;
  if (relaunch && onboardingDone) return <Redirect href={relaunch as Href} />;
  return <Redirect href={onboardingDone ? '/(tabs)/today' : '/onboarding/welcome'} />;
}
