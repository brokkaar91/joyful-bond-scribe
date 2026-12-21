import React from 'react';
import { Redirect } from 'expo-router';

import { useSettings } from '@/store/settings';
import { firstRunRoute, needsVersion } from '@/store/trial';

/** First launch goes to onboarding; after that, straight to Today. */
export default function Index() {
  const { loaded, onboardingDone } = useSettings();
  if (!loaded) return null;
  return <Redirect href={onboardingDone && !needsVersion() ? '/(tabs)/today' : firstRunRoute()} />;
}
