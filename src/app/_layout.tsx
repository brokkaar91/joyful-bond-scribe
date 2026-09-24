import 'react-native-gesture-handler';

import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
      if (!cancelled) setReady(true);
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
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The watcher may navigate straight away (a pause left waiting while the app
  // was closed), so it starts only once the screens below are mounted.
  useEffect(() => {
    if (!ready) return;
    void startForegroundWatcher().catch((e: unknown) => console.error('Detection failed to start', e));
    // App icons are read once, after start-up, so they never slow it down.
    void useAppIcons.getState().load();
    return () => stopForegroundWatcher();
  }, [ready]);

  return (
    <SafeAreaProvider>
      <ThemeProvider forceNight={false} fontsLoaded={fontsLoaded}>
        <StatusBar style="light" />
        {/* No screen renders before the database is open: every screen reads it,
            and a cold start can land on any of them (a pause, a notification). */}
        {ready ? (
          <Stack
            screenOptions={{
              headerShown: false,
              animation: 'fade',
              contentStyle: { backgroundColor: '#070A12' },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="health"
              options={{
                presentation: 'transparentModal',
                animation: 'slide_from_bottom',
                contentStyle: { backgroundColor: 'transparent' },
              }}
            />
            {/* The pause is a full-screen takeover with no way to swipe it away
              by accident; every route below still has an explicit escape. */}
            <Stack.Screen name="pause" options={{ gestureEnabled: false, animation: 'fade' }} />
          </Stack>
        ) : (
          <View style={styles.boot} />
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  boot: { flex: 1, backgroundColor: '#070A12' },
});
