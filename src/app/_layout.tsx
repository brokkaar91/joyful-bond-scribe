import 'react-native-gesture-handler';

import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { openDb } from '@/db';
import { startForegroundWatcher, stopForegroundWatcher } from '@/services/foregroundWatcher';
import { useAppIcons } from '@/store/icons';
import { usePermissions } from '@/store/permissions';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { ThemeProvider } from '@/theme';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  // Only the weights the app uses, imported one by one so the others are not
  // bundled. Fonts ship inside the app; nothing is fetched at runtime.
  const [fontsLoaded] = useFonts({
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });
  const loadSettings = useSettings((s) => s.load);
  const refreshUsage = useUsage((s) => s.refresh);
  const refreshPermissions = usePermissions((s) => s.refresh);
  const watchPermissions = usePermissions((s) => s.watch);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await openDb();
      await Promise.all([loadSettings(), refreshUsage(), refreshPermissions()]);
      if (cancelled) return;
      setReady(true);
      await startForegroundWatcher();
      // App icons are read once, after start-up, so they never slow it down.
      void useAppIcons.getState().load();
    })().catch((e: unknown) => {
      console.error('Screenlimit failed to start', e);
      // The app must still open, even without detection, so the user can read
      // the health check and fix permissions.
      if (!cancelled) setReady(true);
    });

    const unwatch = watchPermissions();
    return () => {
      cancelled = true;
      unwatch();
      stopForegroundWatcher();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider forceNight={false} fontsLoaded={fontsLoaded}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: '#070A12' } }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="health"
            options={{ presentation: 'transparentModal', animation: 'slide_from_bottom', contentStyle: { backgroundColor: 'transparent' } }}
          />
          {/* The pause is a full-screen takeover with no way to swipe it away
              by accident; every route below still has an explicit escape. */}
          <Stack.Screen name="pause" options={{ gestureEnabled: false, animation: 'fade' }} />
        </Stack>
        {ready ? null : null}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
