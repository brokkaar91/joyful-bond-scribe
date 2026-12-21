import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassButton, GlassCard, PrimaryButton, ScreenBackground } from '@/components';
import { REAL_PACKAGE } from '@/config/trial';
import { tr } from '@/i18n';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { useTrial } from '@/store/trial';
import { space, useTheme } from '@/theme';

/**
 * Shown once, when the real ScreenLimit is on this phone too: both at once
 * means two pauses. Force stop, not only the accessibility switch: without that
 * switch the real app falls back on usage access and would keep pausing.
 */
export default function Both() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const steps = [
    tr('Tap “Open ScreenLimit’s page” below.'),
    tr('Tap “Force stop” and confirm. Nothing is deleted.'),
    tr('Come back here. As long as you don’t open the real app, it stays quiet.'),
  ];

  async function done() {
    await useTrial.getState().setTold();
    router.replace('/');
  }

  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl }]}>
        <Text accessibilityRole="header" style={[t.display, { color: c.textPrimary }]}>
          {tr('Put the real ScreenLimit to rest for a while')}
        </Text>
        <Text style={[t.body, { color: c.textSecondary }]}>{tr('It is on this phone too. If both are on, you get two pauses for every app.')}</Text>
        <GlassCard style={styles.card}>
          {steps.map((step, i) => (
            <View key={step} style={styles.step}>
              <Text style={[t.stat, { width: 20, color: c.accent }]}>{i + 1}</Text>
              <Text style={[t.body, { flex: 1, color: c.textPrimary }]}>{step}</Text>
            </View>
          ))}
        </GlassCard>
        <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>
          {tr('After the trial: open the real app and switch its accessibility back on.')}
        </Text>
        <View style={styles.fill} />
        <GlassButton label={tr('Open ScreenLimit’s page')} onPress={() => void PauseLoopNative.openAppInfo(REAL_PACKAGE)} />
        <PrimaryButton label={tr('Done, continue')} onPress={() => void done()} />
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.lg },
  card: { gap: space.base },
  step: { flexDirection: 'row', gap: space.md },
  fill: { flexGrow: 1 },
});
