import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { ScreenBackground } from '@/components';
import { tr } from '@/i18n';
import { runningFocus, startFocus } from '@/services/focus';
import { agreedPackages } from '@/services/plans';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';

/**
 * turtlemode://focus?minutes=30 — a tap on the home-screen widget (W5). Starts
 * "Shield up" of that length and shows it on Today. No apps chosen yet, or one
 * already running, simply opens Today.
 */
export default function FocusLink() {
  const { c, t } = useTheme();
  const { minutes, stop } = useLocalSearchParams<{ minutes?: string; stop?: string }>();

  useEffect(() => {
    const today = () => router.replace('/(tabs)/today');
    void (async () => {
      if (!useSettings.getState().onboardingDone) return router.replace('/onboarding/welcome');
      const m = Number(minutes);
      if (stop || !Number.isFinite(m) || m <= 0) return today();
      try {
        if (await runningFocus()) return today();
        const packages = await agreedPackages();
        if (packages.length > 0) await startFocus(Math.min(m, 240), packages);
      } catch {
        // Today shows what is running, or the card to start one by hand.
      }
      today();
    })();
  }, [minutes, stop]);

  return (
    <ScreenBackground>
      <View style={styles.center}>
        <ActivityIndicator color={c.accent} />
        <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Turtle mode is on.')}</Text>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
});
