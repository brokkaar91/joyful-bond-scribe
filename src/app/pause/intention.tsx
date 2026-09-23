import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  FactCard,
  HoldButton,
  ScreenBackground,
  SelectPill,
  TextButton,
} from '@/components';
import { scheduleIntentionCheck } from '@/services/notifications';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { pauseScreenClosed } from '@/services/foregroundWatcher';
import { usePause } from '@/store/pause';
import { space, useTheme } from '@/theme';

const OPTIONS = [5, 10, 15];

/**
 * P5 — the intention.
 *
 * The user says how long they want, confirms by holding, and gets a quiet timer
 * notification. No lock: when the time is up we ask gently, we do not close
 * anything.
 */
export default function IntentionScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const active = usePause((s) => s.active);
  const resolve = usePause((s) => s.resolve);
  const [minutes, setMinutes] = useState(10);

  async function confirm() {
    await resolve('intention', { intentionMin: minutes });
    await scheduleIntentionCheck(active?.appLabel ?? 'that app', minutes);
    pauseScreenClosed();
    await PauseLoopNative.closePause();
    router.dismissAll();
  }

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.lg },
        ]}
      >
        <Text style={[t.display, { color: c.textPrimary }]}>Okay. For how long?</Text>
        <Text style={[t.body, { color: c.textSecondary }]}>
          You&apos;ll get a gentle nudge when time&apos;s up. No lock: you decide.
        </Text>

        <View style={styles.row}>
          {OPTIONS.map((m) => (
            <SelectPill
              key={m}
              label={`${m} min`}
              selected={minutes === m}
              onPress={() => setMinutes(m)}
              style={styles.pill}
            />
          ))}
        </View>

        {active?.fact ? <FactCard fact={active.fact} compact /> : null}

        <View style={styles.actions}>
          <HoldButton
            label={`${minutes} minutes · hold to confirm`}
            seconds={1.5}
            variant="primary"
            onConfirm={() => void confirm()}
          />
          <TextButton label="Never mind" onPress={() => router.back()} />
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.base },
  row: { flexDirection: 'row', gap: space.md },
  pill: { flex: 1 },
  actions: { gap: space.md, marginTop: space.sm },
});
