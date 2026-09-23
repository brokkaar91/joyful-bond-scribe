import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { FIG8_GRADIENT, ORB_STOPS } from '@/theme/colors';
import { LOOP_MS } from '@/config/constants';
import { evenPoints, path as fig8Path, pathLength } from './fig8';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export type Figure8Props = {
  width: number;
  height: number;
  /** How many times the 8 is travelled. 1 = 8 s, 2 = 16 s, 3 = 24 s. */
  loops?: number;
  /** Dark background variant (night pause, P1n). */
  dark?: boolean;
  /** Static 8, dot resting at the crossing (CLAUDE.md rule 7). */
  reducedMotion?: boolean;
  strokeWidth?: number;
  dotSize?: number;
  /** Fires once the last loop is complete — this enables "Open anyway". */
  onComplete?: () => void;
  /** Fires at the start of every loop with the 1-based loop number. */
  onLoop?: (loop: number) => void;
  /** Fires at 0 s and 4 s of each loop, for the optional haptic tick. */
  onBreathChange?: (phase: 'in' | 'out') => void;
  style?: ViewStyle;
};

/**
 * THE 8 — the brand and the main interaction (SPEC.md §0).
 *
 * A faint track is always visible. A peach→violet gradient stroke draws itself
 * along the 8 in exactly 8 s, linear, while a glowing orb-dot travels the same
 * path at constant speed. Everything — stroke, dot, lobe glows and the In/Out
 * pills — is driven by ONE shared clock so they can never drift apart.
 *
 * The clock counts loops: it runs from 0 to `loops` over `loops × 8 s`, so the
 * fractional part is the position within the current loop.
 */
export default function Figure8({
  width,
  height,
  loops = 1,
  dark = false,
  reducedMotion = false,
  strokeWidth = 4,
  dotSize = 20,
  onComplete,
  onLoop,
  onBreathChange,
  style,
}: Figure8Props) {
  const pad = dotSize / 2 + 4;

  const d = useMemo(() => fig8Path(width, height, pad), [width, height, pad]);
  /** The stroke's dash units are real path length, so a linear offset draws at
      a constant speed no matter how the curve is sampled. */
  const length = useMemo(() => pathLength(width, height, pad), [width, height, pad]);
  /** Equal-spaced samples: index i is exactly i/N of the way round. */
  const pts = useMemo(() => evenPoints(width, height, pad, 240), [width, height, pad]);
  const xs = useMemo(() => pts.map((p) => p.x), [pts]);
  const ys = useMemo(() => pts.map((p) => p.y), [pts]);
  const inputRange = useMemo(() => pts.map((_, i) => i / (pts.length - 1)), [pts]);

  /** The one clock. 0 → loops, linear, one unit per 8-second loop. */
  const clock = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      clock.value = loops;
      onComplete?.();
      return;
    }
    clock.value = 0;
    clock.value = withTiming(
      loops,
      { duration: loops * LOOP_MS, easing: Easing.linear },
      (finished) => {
        'worklet';
        if (finished && onComplete) runOnJS(onComplete)();
      },
    );
    return () => cancelAnimation(clock);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loops, reducedMotion]);

  /** Loop and breath-phase callbacks, derived from the same clock. */
  useEffect(() => {
    if (reducedMotion) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 0; i < loops; i++) {
      timers.push(setTimeout(() => onLoop?.(i + 1), i * LOOP_MS));
      timers.push(setTimeout(() => onBreathChange?.('in'), i * LOOP_MS));
      timers.push(setTimeout(() => onBreathChange?.('out'), i * LOOP_MS + LOOP_MS / 2));
    }
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loops, reducedMotion]);

  /** The gradient stroke draws itself: dashoffset length → 0 over one loop. */
  const strokeProps = useAnimatedProps(() => {
    // At the very end the clock sits on a whole number and `% 1` is 0; the 8
    // must read as complete there, not as empty.
    const p = reducedMotion || clock.value >= loops ? 1 : clock.value % 1;
    return { strokeDashoffset: length * (1 - p) };
  });

  /** The orb walks the equal-spaced samples, so its speed is constant. */
  const dotStyle = useAnimatedStyle(() => {
    const p = reducedMotion ? 0 : clock.value % 1;
    const x = interpolate(p, inputRange, xs);
    const y = interpolate(p, inputRange, ys);
    return { transform: [{ translateX: x - dotSize / 2 }, { translateY: y - dotSize / 2 }] };
  });

  /** Top lobe peaks at 2 s (breathe in), bottom lobe at 6 s (breathe out). */
  const topGlow = useAnimatedStyle(() => {
    if (reducedMotion) return { opacity: 0.35 };
    const p = clock.value % 1;
    return { opacity: interpolate(p, [0, 0.25, 0.5, 1], [0.2, 1, 0.2, 0.2]) };
  });
  const botGlow = useAnimatedStyle(() => {
    if (reducedMotion) return { opacity: 0.35 };
    const p = clock.value % 1;
    return { opacity: interpolate(p, [0, 0.5, 0.75, 1], [0.2, 0.2, 1, 0.2]) };
  });

  const lobeR = Math.min(width * 0.9, height * 0.52);
  const track = dark ? 'rgba(255,255,255,0.14)' : 'rgba(46,42,61,0.08)';
  const glowColor = dark ? 'rgba(169,147,245,0.55)' : 'rgba(228,212,255,0.95)';
  const gid = dark ? 'f8-grad-dark' : 'f8-grad';

  return (
    <View
      style={[{ width, height }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="A figure-8 loop: breathe in on the top loop, out on the bottom loop"
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.lobe,
          { left: width / 2 - lobeR / 2, top: height * 0.27 - lobeR / 2, width: lobeR, height: lobeR, borderRadius: lobeR / 2 },
          topGlow,
        ]}
      >
        <Svg width={lobeR} height={lobeR}>
          <Defs>
            <RadialGradient id="lobe-top" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={glowColor} />
              <Stop offset="0.7" stopColor={glowColor} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Path d={`M0 0 H${lobeR} V${lobeR} H0 Z`} fill="url(#lobe-top)" />
        </Svg>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.lobe,
          { left: width / 2 - lobeR / 2, top: height * 0.73 - lobeR / 2, width: lobeR, height: lobeR, borderRadius: lobeR / 2 },
          botGlow,
        ]}
      >
        <Svg width={lobeR} height={lobeR}>
          <Defs>
            <RadialGradient id="lobe-bot" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={glowColor} />
              <Stop offset="0.7" stopColor={glowColor} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Path d={`M0 0 H${lobeR} V${lobeR} H0 Z`} fill="url(#lobe-bot)" />
        </Svg>
      </Animated.View>

      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={FIG8_GRADIENT.from} />
            <Stop offset="1" stopColor={FIG8_GRADIENT.to} />
          </LinearGradient>
        </Defs>
        <Path d={d} fill="none" stroke={track} strokeWidth={strokeWidth} strokeLinejoin="round" />
        <AnimatedPath
          d={d}
          fill="none"
          stroke={`url(#${gid})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${length} ${length}`}
          animatedProps={strokeProps}
        />
      </Svg>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.dot,
          {
            width: dotSize,
            height: dotSize,
            borderRadius: dotSize / 2,
            borderWidth: Math.max(2, Math.round(dotSize / 6)),
            shadowRadius: dotSize,
          },
          dotStyle,
        ]}
      >
        <Svg width={dotSize} height={dotSize}>
          <Defs>
            <RadialGradient id="orb" cx="35%" cy="30%" r="75%">
              <Stop offset="0" stopColor={ORB_STOPS[0]} />
              <Stop offset="0.18" stopColor={ORB_STOPS[1]} />
              <Stop offset="0.52" stopColor={ORB_STOPS[2]} />
              <Stop offset="0.85" stopColor={ORB_STOPS[3]} />
            </RadialGradient>
          </Defs>
          <Path
            d={`M0 0 H${dotSize} V${dotSize} H0 Z`}
            fill="url(#orb)"
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  lobe: { position: 'absolute', overflow: 'hidden' },
  dot: {
    position: 'absolute',
    left: 0,
    top: 0,
    overflow: 'hidden',
    borderColor: 'rgba(255,255,255,0.7)',
    shadowColor: '#7A5CFA',
    shadowOpacity: 0.55,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
});
