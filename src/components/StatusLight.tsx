import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { tr } from '@/i18n';
import type { Protection } from '@/lib/protection';
import { MIN_TOUCH, space, useTheme } from '@/theme';

/**
 * Red only here: Turtle Mode itself is off. Geoff asked for a red light when
 * something is wrong (2026-12-25). Everything about someone's use stays amber.
 */
const RED = '#E5484D';

/** The light at the top of Today: green when Turtle Mode works, amber when it is slower, red when it is off. */
export default function StatusLight({ status }: { status: Protection }) {
  const { c, t, reducedMotion } = useTheme();
  const opacity = useSharedValue(1);

  // A slow blink; with "Remove animations" on it stays lit (CLAUDE.md rule 7).
  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(opacity);
      opacity.value = 1;
      return;
    }
    opacity.value = withRepeat(withTiming(0.3, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(opacity);
  }, [reducedMotion, opacity]);
  const blink = useAnimatedStyle(() => ({ opacity: opacity.value }));

  if (status === 'unavailable') return null;
  const look = {
    protected: { color: '#22B573', text: c.textPrimary, back: c.glass, edge: c.glassBorder, label: tr('On guard') },
    backup: { color: c.amber, text: c.amber, back: c.amberTint, edge: c.amberBorder, label: tr('Slower') },
    off: { color: RED, text: c.coralText, back: c.coralTint, edge: c.coralBorder, label: tr('Switched off') },
  }[status];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr('Turtle Mode: {label}. See status', { label: look.label })}
      onPress={() => router.push('/health')}
      hitSlop={(MIN_TOUCH - 36) / 2}
      style={[styles.pill, { backgroundColor: look.back, borderColor: look.edge }]}
    >
      <Animated.View style={[styles.dot, { backgroundColor: look.color }, blink]} />
      <Text numberOfLines={1} style={[t.caption, { flexShrink: 1, fontFamily: t.label?.fontFamily, color: look.text }]}>{look.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { minHeight: 36, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, borderRadius: 18, borderWidth: 2 },
  dot: { width: 9, height: 9, borderRadius: 5 },
});
