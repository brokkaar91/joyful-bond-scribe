import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';
import { tr } from '@/i18n';

/** The shield of the logo (src/components/Logo.tsx), 272 × 326. */
export const SHIELD =
  'M136 20 C172 42 210 54 246 56 C250 56 252 58 252 62 L252 160 C252 226 208 274 136 306 C64 274 20 226 20 160 L20 62 C20 58 22 56 26 56 C62 54 100 42 136 20 Z';
/** The outline's length, measured once (getTotalLength). */
export const OUTLINE = 846;
/** One breath: 4 s in, 4 s out. */
const HALF_BREATH_MS = 4000;

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * The pause itself (DECISIONS.md 2026-09-28: the shield, never an 8). The
 * shield's outline fills up over `seconds`, the seconds left count down inside
 * it, and it swells gently with the breath: 4 s in, 4 s out. With "Remove
 * animations" on, the outline is drawn full and only the number counts down
 * (CLAUDE.md rule 7).
 */
export default function BreathingShield({
  seconds,
  size = 150,
  onDone,
  showLabel = true,
}: {
  seconds: number;
  size?: number;
  onDone?: () => void;
  /** "Breathe in… / out…" under the shield; off where the screen says it itself. */
  showLabel?: boolean;
}) {
  const { c, t, reducedMotion } = useTheme();
  const [left, setLeft] = useState(seconds);
  const fill = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const breath = useRef(new Animated.Value(0)).current;
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const started = Date.now();
    const tick = setInterval(() => {
      const remaining = Math.max(0, seconds - Math.floor((Date.now() - started) / 1000));
      setLeft(remaining);
      if (remaining === 0) {
        clearInterval(tick);
        done.current?.();
      }
    }, 250);
    if (reducedMotion) return () => clearInterval(tick);

    const fillAnim = Animated.timing(fill, {
      toValue: 1,
      duration: seconds * 1000,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    const breathAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: HALF_BREATH_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0, duration: HALF_BREATH_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    fillAnim.start();
    breathAnim.start();
    return () => {
      clearInterval(tick);
      fillAnim.stop();
      breathAnim.stop();
    };
  }, [seconds, reducedMotion, fill, breath]);

  const elapsed = seconds - left;
  const breathingIn = Math.floor((elapsed * 1000) / HALF_BREATH_MS) % 2 === 0;
  const height = (size * 366) / 312;
  const dashOffset = fill.interpolate({ inputRange: [0, 1], outputRange: [OUTLINE, 0] });
  const scale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });

  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={tr('{seconds} seconds left. Breathe with the shield.', { seconds: left })}
      style={styles.wrap}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <Svg width={size} height={height} viewBox="-20 -20 312 366">
          <Defs>
            <LinearGradient id="bs-grad" x1="20" y1="20" x2="252" y2="306" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#6F6BFF" />
              <Stop offset="0.5" stopColor="#9A5CF6" />
              <Stop offset="1" stopColor="#C77DFF" />
            </LinearGradient>
          </Defs>
          <Path d={SHIELD} fill="#7C6CFF" fillOpacity={0.14} stroke="rgba(255,255,255,0.12)" strokeWidth={30} strokeLinejoin="round" />
          <AnimatedPath
            d={SHIELD}
            fill="none"
            stroke="url(#bs-grad)"
            strokeWidth={30}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={`${OUTLINE} ${OUTLINE}`}
            strokeDashoffset={dashOffset}
          />
        </Svg>
        {/* A normal Text over the shield, so the number uses the app's font everywhere. */}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
          <Text style={[t.display, { fontSize: (size * 88) / 312, lineHeight: (size * 100) / 312, color: '#F1EDFF' }]}>
            {String(left)}
          </Text>
        </View>
      </Animated.View>
      {showLabel ? (
        <Text style={[t.heading, { fontSize: 20, color: c.textPrimary }]}>
          {left === 0 ? tr('Well done.') : breathingIn ? tr('Breathe in…') : tr('Breathe out…')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 6 },
  // The shield's body sits a little above the middle of its box.
  center: { alignItems: 'center', justifyContent: 'center', paddingBottom: '6%' },
});
