import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassButton, PrimaryButton, ScreenBackground } from '@/components';
import { THINK_TIMER_SEC } from '@/config/constants';
import { leavePause, thinkingStarted } from '@/services/foregroundWatcher';
import { usePause } from '@/store/pause';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

/**
 * B3 — the think timer (v2). Two minutes, a big clock, and both ways out the
 * whole time: it is not a lock. Solving it yourself is what the streak counts.
 */
export default function ThinkTimerScreen() {
  const { c, t, reducedMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const active = usePause((s) => s.active);
  const resolve = usePause((s) => s.resolve);
  const [left, setLeft] = useState(THINK_TIMER_SEC);
  const app = active?.appLabel ?? 'AI';

  useEffect(() => {
    thinkingStarted(THINK_TIMER_SEC);
    const id = setInterval(() => setLeft((v) => (v <= 1 ? 0 : v - 1)), 1000);
    return () => clearInterval(id);
  }, []);

  async function solvedIt() {
    await resolve('let-go', { alternative: 'thought-first' });
    await leavePause('home');
  }

  async function openAnyway() {
    await resolve('opened', { alternative: 'thought-first' });
    await leavePause('app');
  }

  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl },
        ]}
      >
        <View style={styles.middle}>
          <Text accessibilityRole="header" style={[t.display, { fontSize: 36, lineHeight: 40, color: c.textPrimary }]}>
            {tr('Your turn.')}
          </Text>
          <Text style={[t.body, { color: '#C9D0E0' }]}>
            {tr('What do you already know? Sketch an answer in your head, on paper, anywhere.')}
          </Text>
          <Text
            accessibilityRole="timer"
            accessibilityLabel={left === 0 ? tr('Time is up') : trCount(Math.ceil(left / 60), '{n} minute left', '{n} minutes left')}
            style={[t.numeric, styles.clock, { color: left === 0 ? c.link : c.accent }]}
          >
            {reducedMotion && left > 0 ? tr('{n} min', { n: Math.ceil(left / 60) }) : clock}
          </Text>
          {left === 0 ? (
            <Text style={[t.body, { color: c.textSecondary }]}>{tr('Time’s up. Whatever you have is a start.')}</Text>
          ) : null}
        </View>

        <PrimaryButton label={tr('I’ve got it — no AI needed')} onPress={() => void solvedIt()} />
        <GlassButton label={tr('Done trying — open {app}', { app })} onPress={() => void openAnyway()} />
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.md },
  middle: { flexGrow: 1, justifyContent: 'center', gap: space.lg },
  clock: { fontSize: 96, lineHeight: 100, fontVariant: ['tabular-nums'] },
});
