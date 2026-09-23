import 'react-native-gesture-handler';

import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { openDb } from '@/db';
import { startForegroundWatcher, stopForegroundWatcher } from '@/services/foregroundWatcher';
import { usePermissions } from '@/store/permissions';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { ThemeProvider } from '@/theme';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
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
    })().catch((e: unknown) => {
      console.error('PauseLoop8 failed to start', e);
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
      <ThemeProvider forceNight={false}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="(tabs)" />
          {/* The pause is a full-screen takeover with no way to swipe it away
              by accident; every route below still has an explicit escape. */}
          <Stack.Screen name="pause" options={{ gestureEnabled: false, animation: 'fade' }} />
        </Stack>
        {ready ? null : null}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
