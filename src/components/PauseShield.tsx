import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type AnimatedStyle,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';
import { tr } from '@/i18n';

import { DOORS_CLOSE_MS, DoorsShield } from './BlockIntros';
import { useMotionOn } from './Motion';
import type { ShieldTone } from './StrictShield';

/**
 * The shield on the pause screen (./PauseLayout): one picture for every pause
 * and block (Geoff, 2026-12-25), in one fixed color per kind: violet when an app
 * opens, green for the Scroll limit, blue for Focus and blocks, violet with a
 * lock where it stays closed. Its two halves slide over the app and close
 * with a soft thud (SP4, 2026-10-12). After that it either breathes with you
 * while the seconds count down in it, or stays shut with a lock in it. With
 * "Remove animations" on it is simply closed and only the number counts down
 * (CLAUDE.md rule 7).
 */

/** One breath: 4 s in, 4 s out. */
const HALF_BREATH_S = 4;

/** Under this height (dp) the pause has to fit in less: smaller shield, no room kept free. */
export const SHORT_SCREEN = 700;

/** Smaller on a short phone, where the card and the buttons need the room. */
function useShieldSize(): number {
  const { height } = useWindowDimensions();
  return height < SHORT_SCREEN ? 80 : height < 820 ? 118 : 140;
}

type About = { packageName: string; label: string; site?: boolean; tone?: ShieldTone };

/** The glow behind the shield, in its color. */
const GLOW: Partial<Record<ShieldTone, [string, string]>> = { green: ['#10B981', '#34D399'], blue: ['#3B82F6', '#38BDF8'] };

/** A pause: breathe along for `seconds`, then `onDone`. */
export function BreathingShield({ seconds, onDone, ...about }: About & { seconds: number; onDone: () => void }) {
  const { t } = useTheme();
  const motion = useMotionOn();
  const size = useShieldSize();
  const [left, setLeft] = useState(seconds);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const started = Date.now();
    const tick = setInterval(() => {
      const remaining = Math.max(0, seconds - Math.floor((Date.now() - started) / 1000));
      setLeft(remaining);
      if (remaining === 0) {
        clearInterval(tick);
        done.current();
      }
    }, 250);
    return () => clearInterval(tick);
  }, [seconds]);

  const breath = useSharedValue(motion ? 0 : 0.5);
  // The shield only starts to breathe once the doors are shut.
  const settled = useSharedValue(motion ? 0 : 1);
  useEffect(() => {
    if (!motion) return;
    const half = { duration: HALF_BREATH_S * 1000, easing: Easing.inOut(Easing.sin) };
    breath.value = withRepeat(withSequence(withTiming(1, half), withTiming(0, half)), -1);
    settled.value = withDelay(DOORS_CLOSE_MS, withTiming(1, { duration: 600 }));
  }, [motion, breath, settled]);
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.06 * breath.value * settled.value }] }));
  const glow = useAnimatedStyle(() => ({
    opacity: settled.value * (0.25 + 0.55 * breath.value),
    transform: [{ scale: 0.8 + 0.35 * breath.value }],
  }));

  const breathingIn = Math.floor((seconds - left) / HALF_BREATH_S) % 2 === 0;
  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={tr('{seconds} seconds left. Breathe with the shield.', { seconds: left })}
    >
      <Stage size={size} tone={about.tone} glow={glow} caption={left === 0 ? tr('Well done.') : breathingIn ? tr('Breathe in…') : tr('Breathe out…')}>
        <Animated.View style={swell}>
          <DoorsShield play={motion} size={size} {...about}>
            <Text style={[t.display, { fontSize: size * 0.32, lineHeight: size * 0.36, color: '#F1EDFF' }]}>{String(left)}</Text>
          </DoorsShield>
        </Animated.View>
      </Stage>
    </View>
  );
}

/**
 * A block without "Open anyway": the same shield, shut. In it a lock, the time
 * left of a wait (`progress` draws the outline along) or a check.
 */
export function ClosedShield({
  play,
  progress = 1,
  caption,
  beside,
  children,
  ...about
}: About & {
  /** Whether the doors still have to close, or are shut already. */
  play: boolean;
  progress?: number;
  caption: string;
  /** Drawn over the row the shield stands in, such as the friend who has the key. */
  beside?: React.ReactNode;
  children: (size: number) => React.ReactNode;
}) {
  const size = useShieldSize();
  return (
    <Stage size={size} glow={styles.still} caption={caption} beside={beside}>
      <DoorsShield play={play} size={size} progress={progress} {...about}>
        {children(size)}
      </DoorsShield>
    </Stage>
  );
}

/** Where the shield stands: its glow behind it, one line under it. */
function Stage({
  size,
  tone = 'violet',
  glow,
  caption,
  beside,
  children,
}: {
  size: number;
  tone?: ShieldTone;
  glow: StyleProp<AnimatedStyle<StyleProp<ViewStyle>>>;
  caption: string;
  beside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { c, t } = useTheme();
  const halo = size * 1.57;
  const [inner, outer] = GLOW[tone] ?? ['#9A5CF6', '#6F6BFF'];
  return (
    <View style={styles.stage}>
      <View style={[styles.row, { height: (size * 366) / 312 + 8 }]}>
        <Animated.View pointerEvents="none" style={[styles.halo, { width: halo, height: halo }, glow]}>
          <Svg width={halo} height={halo} viewBox="0 0 220 220">
            <Defs>
              <RadialGradient id="shield-glow" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={inner} stopOpacity={0.55} />
                <Stop offset="0.6" stopColor={outer} stopOpacity={0.15} />
                <Stop offset="1" stopColor={outer} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={110} cy={110} r={110} fill="url(#shield-glow)" />
          </Svg>
        </Animated.View>
        {children}
        {beside}
      </View>
      <Text style={[t.heading, styles.caption, { color: c.textPrimary }]}>{caption}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', gap: 10, paddingVertical: 4 },
  row: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute' },
  still: { opacity: 0.5 },
  caption: { fontSize: 20, lineHeight: 26, textAlign: 'center' },
});
