import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { ScreenBackground } from '@/components';
import { tr } from '@/i18n';
import { FREE_LIMITS } from '@/lib/premium';
import { focusPackages, runningFocus, startFocus } from '@/services/focus';
import { isPremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { firstRunRoute } from '@/store/trial';
import { space, useTheme } from '@/theme';

/**
 * screenlimit://focus?minutes=30 — a tap on the home-screen widget (W5). Starts
 * a Focus of that length and shows it on Today. Longer than the free limit
 * without Premium opens the paywall; no apps chosen yet, or a Focus already
 * running, simply opens Today.
 */
export default function FocusLink() {
  const { c, t } = useTheme();
  const { minutes, stop } = useLocalSearchParams<{ minutes?: string; stop?: string }>();

  useEffect(() => {
    const today = () => router.replace('/(tabs)/today');
    void (async () => {
      if (!useSettings.getState().onboardingDone) return router.replace(firstRunRoute());
      const m = Number(minutes);
      if (stop || !Number.isFinite(m) || m <= 0) return today();
      if (m > FREE_LIMITS.focusMinutes && !isPremium()) {
        return router.replace({ pathname: '/paywall', params: { source: 'feature', feature: 'focus' } });
      }
      try {
        if (await runningFocus()) return today();
        const packages = await focusPackages();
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
        <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Shield up.')}</Text>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
});
