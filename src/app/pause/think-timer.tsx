import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Chip,
  FactCard,
  GlassButton,
  PrimaryButton,
  ProgressRing,
  ScreenBackground,
} from '@/components';
import { THINK_TIMER_SEC } from '@/config/constants';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { pauseScreenClosed } from '@/services/foregroundWatcher';
import { usePause } from '@/store/pause';
import { space, useTheme } from '@/theme';

const CUES = ['What do I already know?', 'What would I try first?', "What's the real question?"];

/**
 * T2 — the think timer.
 *
 * Two minutes with thinking cues. It is not a lock: "Still stuck · open AI" is
 * there the whole time. Solving it yourself is what the streak counts.
 */
export default function ThinkTimerScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const active = usePause((s) => s.active);
  const resolve = usePause((s) => s.resolve);
  const [left, setLeft] = useState(THINK_TIMER_SEC);

  useEffect(() => {
    const id = setInterval(() => setLeft((v) => (v <= 1 ? 0 : v - 1)), 1000);
    return () => clearInterval(id);
  }, []);

  async function solvedIt() {
    await resolve('let-go', { alternative: 'thought-first' });
    pauseScreenClosed();
    await PauseLoopNative.goHome();
    router.dismissAll();
  }

  async function openAnyway() {
    await resolve('opened', { alternative: 'thought-first' });
    pauseScreenClosed();
    await PauseLoopNative.closePause();
    router.dismissAll();
  }

  const mins = Math.floor(left / 60);
  const secs = String(left % 60).padStart(2, '0');

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.lg },
        ]}
      >
        <Chip label={`Think first · ${active?.appLabel ?? 'AI'}`} tone="tint" style={styles.centered} />

        <View style={styles.ring}>
          <ProgressRing
            size={200}
            stroke={12}
            progress={1 - left / THINK_TIMER_SEC}
            id="think"
          >
            <Text style={[t.numeric, { color: c.textPrimary }]}>{`${mins}:${secs}`}</Text>
            <Text style={[t.caption, { color: c.textMuted }]}>your turn</Text>
          </ProgressRing>
        </View>

        <Text style={[t.display, styles.centered, { color: c.textPrimary }]}>Your turn.</Text>
        <Text style={[t.body, styles.centered, { color: c.textSecondary }]}>
          Think it through. A few words on paper help.
        </Text>

        <View style={styles.cues}>
          {CUES.map((cue) => (
            <Chip key={cue} label={cue} />
          ))}
        </View>

        {active?.fact ? <FactCard fact={active.fact} compact /> : null}

        <View style={styles.actions}>
          <PrimaryButton label="I figured it out" onPress={() => void solvedIt()} />
          <GlassButton
            label={left > 0 ? `Still stuck · open AI` : 'Compare with AI'}
            onPress={() => void openAnyway()}
          />
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.base },
  ring: { alignItems: 'center', marginVertical: space.base },
  centered: { textAlign: 'center', alignSelf: 'center' },
  cues: { gap: space.sm, alignItems: 'center' },
  actions: { gap: space.md, marginTop: space.sm },
});
