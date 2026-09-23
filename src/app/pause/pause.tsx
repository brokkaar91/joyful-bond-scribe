import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppChip,
  BreathPills,
  Chip,
  FactCard,
  Figure8,
  GlassButton,
  HoldButton,
  PrimaryButton,
  ScreenBackground,
} from '@/components';
import { FIG8_HEIGHT, FIG8_WIDTH, LOOP_MS } from '@/config/constants';
import { formatClock, ordinal } from '@/lib/format';
import { loopPillLabel } from '@/lib/firmness';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { pauseScreenClosed } from '@/services/foregroundWatcher';
import { usePause } from '@/store/pause';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';

/**
 * P1 / P2 — The Pause.
 *
 * Full screen over the app the user just opened. The 8 draws itself while the
 * orb travels it; "Open anyway" only becomes available once the 8 is complete,
 * which is the whole point: the 8 seconds are the pause. "Let it go" sends the
 * user home. Every pause is escapable (CLAUDE.md rule 5).
 */
export default function PauseScreen() {
  const { c, t, isNight, reducedMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const active = usePause((s) => s.active);
  const resolve = usePause((s) => s.resolve);
  const haptics = useSettings((s) => s.hapticsEnabled);

  const [complete, setComplete] = useState(reducedMotion);
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  const [loop, setLoop] = useState(1);
  const [countdown, setCountdown] = useState(8);

  const loops = active?.shape.loops ?? 1;

  // The hardware back button must not be a way to skip the 8 — it does the same
  // as "Let it go", which is always allowed.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void letItGo();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Reduced motion gets a quiet 8 → 0 countdown instead of the animation. */
  useEffect(() => {
    if (!reducedMotion) return;
    setCountdown(loops * 8);
    const id = setInterval(() => setCountdown((v) => (v <= 1 ? 0 : v - 1)), 1000);
    const done = setTimeout(() => setComplete(true), loops * LOOP_MS);
    return () => {
      clearInterval(id);
      clearTimeout(done);
    };
  }, [reducedMotion, loops]);

  const onBreathChange = useCallback(
    (next: 'in' | 'out') => {
      setPhase(next);
      if (haptics) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    },
    [haptics],
  );

  const letItGo = useCallback(async () => {
    await resolve('let-go');
    pauseScreenClosed();
    await PauseLoopNative.goHome();
    router.dismissAll();
  }, [resolve]);

  const openAnyway = useCallback(async () => {
    await resolve('opened');
    pauseScreenClosed();
    await PauseLoopNative.closePause();
    router.dismissAll();
  }, [resolve]);

  const askNeed = useCallback(() => {
    router.push('/pause/need');
  }, []);

  if (!active) {
    // The store was cleared under us (a stale screen after a restart).
    pauseScreenClosed();
    return null;
  }

  const overBudget = active.overBudget;
  const headline = isNight
    ? "It's late. Breathe."
    : overBudget
      ? 'Your budget is used up.'
      : 'Take a breath.';
  const subline = isNight
    ? 'Follow the 8, then decide if this is worth your sleep.'
    : overBudget
      ? 'This pause is a little longer. Take your time.'
      : 'Follow the 8: up to breathe in, down to breathe out.';

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg },
        ]}
      >
        <AppChip
          label={active.appLabel}
          detail={
            isNight
              ? formatClock(new Date())
              : `${ordinal(active.openCountToday)} time today`
          }
          tone={overBudget ? 'warning' : 'neutral'}
        />

        {overBudget ? (
          <Chip label="Budget used" tone="warning" style={styles.centered} />
        ) : null}

        <View style={styles.eight}>
          <Figure8
            width={FIG8_WIDTH}
            height={FIG8_HEIGHT}
            loops={loops}
            dark={isNight}
            reducedMotion={reducedMotion}
            onComplete={() => setComplete(true)}
            onLoop={setLoop}
            onBreathChange={onBreathChange}
          />
        </View>

        {reducedMotion ? (
          <Text style={[t.title, styles.centered, { color: c.textSecondary }]}>{countdown}</Text>
        ) : (
          <BreathPills phase={phase} />
        )}

        <View style={styles.pills}>
          <Chip label={loopPillLabel(loops)} tone="tint" />
          {loops > 1 ? <Chip label={`Loop ${loop} of ${loops}`} tone="neutral" /> : null}
        </View>

        <Text style={[t.display, styles.centered, { color: c.textPrimary }]}>{headline}</Text>
        <Text style={[t.body, styles.centered, { color: c.textSecondary }]}>{subline}</Text>

        {active.fact ? <FactCard fact={active.fact} /> : null}

        <View style={styles.actions}>
          <PrimaryButton
            label={isNight ? 'Let it go · sleep well' : 'Let it go'}
            onPress={() => void letItGo()}
          />

          {/* "Open anyway" is deliberately unavailable until the 8 is done. It
              is never removed — only postponed by the length of the pause. */}
          {active.shape.holdToOpen ? (
            <HoldButton
              label={complete ? 'Open anyway · hold 3 s' : 'Open anyway'}
              seconds={3}
              disabled={!complete}
              onConfirm={() => void openAnyway()}
            />
          ) : (
            <GlassButton
              label="Open anyway"
              disabled={!complete}
              onPress={() => void openAnyway()}
            />
          )}

          {active.shape.askNeed ? (
            <GlassButton label="What am I looking for?" onPress={askNeed} />
          ) : null}
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.base, alignItems: 'stretch' },
  eight: { alignItems: 'center', marginVertical: space.sm },
  centered: { textAlign: 'center', alignSelf: 'center' },
  pills: { flexDirection: 'row', gap: space.sm, justifyContent: 'center', flexWrap: 'wrap' },
  actions: { gap: space.md, marginTop: space.sm },
});
