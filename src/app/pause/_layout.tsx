import React from 'react';
import { Stack } from 'expo-router';

import { ThemeProvider } from '@/theme';
import { useSettings } from '@/store/settings';
import { isNightHour } from '@/theme/ThemeProvider';

/**
 * The pause screens are the only place the night palette applies: a bright
 * screen in bed is the problem we are trying to help with.
 */
export default function PauseLayout() {
  const nightEnabled = useSettings((s) => s.nightModeEnabled);
  const night = nightEnabled && isNightHour(new Date());

  return (
    <ThemeProvider forceNight={night}>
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
