import React from 'react';
import { Stack } from 'expo-router';

import { Bars, ThemeProvider } from '@/theme';
import { useSettings } from '@/store/settings';
import { isNightHour } from '@/theme/night';

/**
 * Late in the evening a shield is dark, also on a phone that is not: a bright
 * screen in bed is the problem we are trying to help with.
 */
export default function PauseLayout() {
  const nightEnabled = useSettings((s) => s.nightModeEnabled);
  const night = nightEnabled && isNightHour(new Date());

  return (
    <ThemeProvider {...(night ? { forceNight: true } : {})}>
      <Bars />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          gestureEnabled: false,
          presentation: 'fullScreenModal',
        }}
      />
    </ThemeProvider>
  );
}

/** A screen that crashes shows a way out instead of a blank app. */
export { ScreenError as ErrorBoundary } from '@/components';
