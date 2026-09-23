import React, { useCallback, useEffect } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppChip, FactCard, GlassCard, ScreenBackground, TextButton } from '@/components';
import { ordinal } from '@/lib/format';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { pauseScreenClosed } from '@/services/foregroundWatcher';
import { usePause } from '@/store/pause';
import { radius, space, useTheme } from '@/theme';

/**
 * T1 — Think first.
 *
 * The AI equivalent of the pause: before an AI app opens, one question. This is
 * the "keep your mind your own" pillar — the point is not to keep people away
 * from AI, it is to give their own thinking the first go.
 */
export default function ThinkFirstScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const active = usePause((s) => s.active);
  const resolve = usePause((s) => s.resolve);

  const open = useCallback(
    async (need?: string) => {
      await resolve('opened', need ? { alternative: need } : undefined);
      pauseScreenClosed();
      await PauseLoopNative.closePause();
      router.dismissAll();
    },
    [resolve],
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void (async () => {
        await resolve('let-go');
        pauseScreenClosed();
        await PauseLoopNative.goHome();
        router.dismissAll();
      })();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choices = [
    {
      title: 'Yes, let me try first',
      subtitle: 'Start a 2-minute think timer',
      onPress: () => router.push('/pause/think-timer'),
    },
    {
      title: "I'll start, then check with AI",
      subtitle: 'Your own idea first, then compare',
      onPress: () => router.push('/pause/think-timer'),
    },
    {
      title: 'I need a fact or a source',
      subtitle: "Open for a quick lookup — doesn't count as an AI moment",
      onPress: () => void open('lookup'),
    },
    {
      title: "I'm really stuck",
      subtitle: 'Open AI, no guilt',
      onPress: () => void open('stuck'),
    },
  ];

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg },
        ]}
      >
        {active ? (
          <AppChip
            label={active.appLabel}
            detail={`${ordinal(active.openCountToday)} time today`}
          />
        ) : null}

        <Text style={[t.display, { color: c.textPrimary }]}>Can you do this without AI?</Text>
        <Text style={[t.body, { color: c.textSecondary }]}>Give your own brain the first go.</Text>

        <View style={styles.choices}>
          {choices.map((choice) => (
            <Pressable
              key={choice.title}
              accessibilityRole="button"
              accessibilityLabel={`${choice.title}. ${choice.subtitle}`}
              onPress={choice.onPress}
              style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}
            >
              <GlassCard style={styles.choice}>
                <Text style={[t.heading, { color: c.textPrimary }]}>{choice.title}</Text>
                <Text style={[t.caption, { color: c.textMuted }]}>{choice.subtitle}</Text>
              </GlassCard>
            </Pressable>
          ))}
        </View>

        {active?.fact ? <FactCard fact={active.fact} /> : null}

        <TextButton label="Just open" onPress={() => void open()} />
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.base },
  choices: { gap: space.md },
  choice: { borderRadius: radius.lg, gap: space.xs },
});
