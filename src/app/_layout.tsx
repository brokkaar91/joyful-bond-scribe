import 'react-native-gesture-handler';

import React, { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { router, Stack } from 'expo-router';
import * as SystemUI from 'expo-system-ui';
import { useFonts } from 'expo-font';
import { Baloo2_700Bold } from '@expo-google-fonts/baloo-2/700Bold';
import { Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2/800ExtraBold';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { SystemBars } from 'react-native-edge-to-edge';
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
import { useStart } from '@/store/start';
import { useUsage } from '@/store/usage';
import { runningFocus } from '@/services/focus';
import { settleIn } from '@/services/settleIn';
import { watchWidgets } from '@/services/widgets';
import { updateFocusWidget } from '@/widgets/timeLeftState';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { ThemeProvider, useTheme } from '@/theme';
import { useGame } from '@/game/store';

/** However slow the phone: after this the screens are there, shield or not. */
const COVER_MS = 8_000;
/** The shield fades in; until then Today is under it. */
const FADE_MS = 400;

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const covered = useStart((s) => s.waiting);
  // Only the weights the app uses, imported one by one so the others are not
  // bundled. Fonts ship inside the app; nothing is fetched at runtime.
  const [fontsLoaded] = useFonts({
    Baloo2_700Bold,
    Baloo2_800ExtraBold,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });
  const loadSettings = useSettings((s) => s.load);
  const refreshUsage = useUsage((s) => s.refresh);
  const refreshPermissions = usePermissions((s) => s.refresh);
  const watchPermissions = usePermissions((s) => s.watch);
  // Every text is looked up while rendering, so a new language rebuilds the screens.
  const language = useSettings((s) => s.language);
  const look = useSettings((s) => s.look);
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
      // What an earlier version kept becomes the agreement, before it is read.
      await settleIn();
      await Promise.all([loadSettings(), refreshUsage(), refreshPermissions(), useDeal.getState().load(), useGame.getState().load()]);
      const waiting = await PauseLoopNative.hasPendingPause().catch(() => false);
      if (cancelled) return;
      useStart.setState({ waiting });
      setReady(true);
    })().catch((e: unknown) => {
      console.error('The app failed to start', e);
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

  // The widget follows the app: its language, and whether "Shield up" runs.
  useEffect(() => {
    if (!ready) return;
    void runningFocus().then(updateFocusWidget).catch(() => undefined);
  }, [ready, language]);

  // The watcher may navigate straight away (a pause left waiting while the app
  // was closed), so it starts only once the screens below are mounted.
  useEffect(() => {
    if (!ready) return;
    const uncover = () => useStart.setState({ waiting: false });
    let timer = setTimeout(uncover, COVER_MS);
    void startForegroundWatcher()
      .catch((e: unknown) => console.error('Detection failed to start', e))
      .finally(() => {
        clearTimeout(timer);
        timer = setTimeout(uncover, FADE_MS);
      });
    // App icons are read once, after start-up, so they never slow it down.
    void useAppIcons.getState().load();
    // Yesterday is over: its shells, and what there is to tell about it.
    void useGame.getState().refresh();
    // What is left, on the home-screen widget.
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
      void useGame.getState().refresh();
      // "Shield up" may have ended while the app was away.
      void runningFocus().then(updateFocusWidget).catch(() => undefined);
    });
    void ensureBaseline().catch(() => undefined);
    void dropChallenge().catch(() => undefined);
    // An invited friend counts after 3 days of use; each start is a day seen.
    void trackInvite().catch(() => undefined);

    return () => {
      clearTimeout(timer);
      stopForegroundWatcher();
      stopWidgets();
      stopNotifications();
      stopPremium();
      appState.remove();
    };
  }, [ready]);

  return (
    <SafeAreaProvider>
      <ThemeProvider look={look} fontsLoaded={fontsLoaded}>
        <Screens ready={ready} covered={covered} language={language} />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/** Inside the theme, so that what is behind and around the screens has its colors too. */
function Screens({ ready, covered, language }: { ready: boolean; covered: boolean; language: string }) {
  const { c, isNight } = useTheme();
  const boot = { flex: 1, backgroundColor: c.bg };
  // Behind the screens too: otherwise a night look flashes light while one opens.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.bg).catch(() => undefined);
  }, [c.bg]);
  return (
      <>
        {/* The clock at the top and the buttons at the bottom: dark by day, light at night. */}
        <SystemBars style={isNight ? 'light' : 'dark'} />
        {/* No screen renders before the database is open: every screen reads it,
            and a cold start can land on any of them (a pause, a notification). */}
        {ready ? (
          <Stack
            key={language}
            screenOptions={{
              headerShown: false,
              animation: 'fade',
              contentStyle: { backgroundColor: c.bg },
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
          <View style={boot} />
        )}
        {covered ? <View style={[StyleSheet.absoluteFill, boot]} /> : null}
      </>
  );
}
