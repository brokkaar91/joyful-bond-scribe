import 'react-native-gesture-handler';

import React, { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { router, Stack } from 'expo-router';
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
import { ownAppOpened, startForegroundWatcher, stopForegroundWatcher, syncNativeWatchLists } from '@/services/foregroundWatcher';
import { ensureBaseline } from '@/services/baseline';
import { trackInvite } from '@/services/invites';
import { dropChallenge, openNotificationTargets, prepareNotifications, syncTrialReminder } from '@/services/notifications';
import { useAppIcons } from '@/store/icons';
import { useDeal } from '@/store/deal';
import { usePermissions } from '@/store/permissions';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { runningFocus } from '@/services/focus';
import { settleIn } from '@/services/settleIn';
import { watchWidgets } from '@/services/widgets';
import { updateFocusWidget } from '@/widgets/timeLeftState';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { ThemeProvider } from '@/theme';

/** However slow the phone: after this the screens are there, shield or not. */
const COVER_MS = 8_000;
/** The shield fades in; until then Today is under it. */
const FADE_MS = 400;

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  /** Started by Android for an app that was opened: no glimpse of Today before its shield. */
  const [covered, setCovered] = useState(false);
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
  // Every text is looked up while rendering, so a new language rebuilds the screens.
  const language = useSettings((s) => s.language);
  const shownLanguage = useRef<string | null>(null);

  // After a language change the screens below are rebuilt, and Android does
  // not reliably bring back the screen that was open (it landed on "Age").
  // Go back to Settings, where the change was made, on a clean stack.
  useEffect(() => {
    if (!ready) return;
    if (shownLanguage.current === null || shownLanguage.current === language) {
      shownLanguage.current = language;
      return;
    }
    shownLanguage.current = language;
    const timer = setTimeout(() => {
      if (router.canDismiss()) router.dismissAll();
      // Before onboarding is done the only place to change it is Welcome.
      router.replace(useSettings.getState().onboardingDone ? '/(tabs)/more' : '/onboarding/welcome');
    }, 0);
    return () => clearTimeout(timer);
  }, [language, ready]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await openDb();
      // Premium first: which modules are on depends on it.
      await usePremium.getState().load();
      await Promise.all([loadSettings(), refreshUsage(), refreshPermissions(), useDeal.getState().load()]);
      await settleIn();
      const waiting = await PauseLoopNative.hasPendingPause().catch(() => false);
      if (cancelled) return;
      setCovered(waiting);
      setReady(true);
    })().catch((e: unknown) => {
      console.error('ScreenLimit failed to start', e);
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

  // The widget follows the app: its language, and whether "Quiet time" runs.
  useEffect(() => {
    if (!ready) return;
    void runningFocus().then(updateFocusWidget).catch(() => undefined);
  }, [ready, language]);

  // The watcher may navigate straight away (a pause left waiting while the app
  // was closed), so it starts only once the screens below are mounted.
  useEffect(() => {
    if (!ready) return;
    let uncover = setTimeout(() => setCovered(false), COVER_MS);
    void startForegroundWatcher()
      .catch((e: unknown) => console.error('Detection failed to start', e))
      .finally(() => {
        clearTimeout(uncover);
        uncover = setTimeout(() => setCovered(false), FADE_MS);
      });
    // App icons are read once, after start-up, so they never slow it down.
    void useAppIcons.getState().load();
    // What is left per app, on the home-screen widget.
    const stopWidgets = watchWidgets();
    const stopNotifications = openNotificationTargets((url) => router.push(url as never));
    void prepareNotifications().catch(() => undefined);

    // When Premium starts or ends, what is paused changes with it: refresh the
    // screens that read modules, and tell the native side.
    const stopPremium = usePremium.subscribe((next, prev) => {
      // A free trial began, was canceled, or became a paid year: its reminder follows.
      const [a, b] = [next.entitlement, prev.entitlement];
      if (a.kind !== b.kind || a.willRenew !== b.willRenew || a.expiresAt !== b.expiresAt) {
        void syncTrialReminder(a).catch(() => undefined);
      }
      if (next.entitled === prev.entitled) return;
      useSettings.setState({ modules: { ...useSettings.getState().modules } });
      void syncNativeWatchLists();
    });
    // A renewal, an expiry or a refund can happen while the app is closed.
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      // Our own app is never reported as an app switch; being here ends any
      // visit to another app.
      void ownAppOpened();
      void usePremium.getState().refresh();
      // Back from Android's settings, usage access may have just been given.
      void usePermissions.getState().refresh().then(ensureBaseline).catch(() => undefined);
      void trackInvite().catch(() => undefined);
      // "Quiet time" may have ended while the app was away.
      void runningFocus().then(updateFocusWidget).catch(() => undefined);
    });
    void ensureBaseline().catch(() => undefined);
    void dropChallenge().catch(() => undefined);
    // An invited friend counts after 3 days of use; each start is a day seen.
    void trackInvite().catch(() => undefined);

    return () => {
      clearTimeout(uncover);
      stopForegroundWatcher();
      stopWidgets();
      stopNotifications();
      stopPremium();
      appState.remove();
    };
  }, [ready]);

  return (
    <SafeAreaProvider>
      <ThemeProvider forceNight={false} fontsLoaded={fontsLoaded}>
        <StatusBar style="light" />
        {/* No screen renders before the database is open: every screen reads it,
            and a cold start can land on any of them (a pause, a notification). */}
        {ready ? (
          <Stack
            key={language}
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
            <Stack.Screen name="paywall" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="invite" />
            <Stack.Screen name="week-story" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          </Stack>
        ) : (
          <View style={styles.boot} />
        )}
        {covered ? <View style={[StyleSheet.absoluteFill, styles.boot]} /> : null}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  boot: { flex: 1, backgroundColor: '#070A12' },
});
