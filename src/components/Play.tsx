import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { space, useTheme } from '@/theme';
import { toneOf, type Tone } from '@/theme/colors';
import { Thing, type ThingName } from '@/turtle';

import { useMotionOn } from './Motion';

/** The small parts the screens of the game are made of (docs/TURTLE.md). */

/** A thick bar that fills once when it comes on. `share` 0–1. */
export function Bar({ share, height = 14, color, track, delay = 150, style }: { share: number; height?: number; color?: string; track?: string; delay?: number; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const motion = useMotionOn();
  const to = Math.min(1, Math.max(0, share));
  const at = useSharedValue(motion ? 0 : to);
  useEffect(() => {
    at.value = motion ? withDelay(delay, withTiming(to, { duration: 800, easing: Easing.out(Easing.cubic) })) : to;
  }, [to, motion, delay, at]);
  // Never narrower than it is high, or a little would be a sliver.
  const fill = useAnimatedStyle(() => ({ width: `${at.value * 100}%`, minWidth: at.value > 0 ? height : 0 }));
  return (
    <View style={[{ height, borderRadius: height / 2, backgroundColor: track ?? c.track, overflow: 'hidden' }, style]}>
      <Animated.View style={[{ height, borderRadius: height / 2, backgroundColor: color ?? c.bar }, fill]}>
        {height >= 10 ? <View style={{ position: 'absolute', top: height * 0.2, left: height * 0.45, right: height * 0.45, height: Math.max(2, height * 0.18), borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.45)' }} /> : null}
      </Animated.View>
    </View>
  );
}

/** A little label with a drawing in it: the days in a row, the shells. */
export function Pill({ thing, text, label = text, tone, onPress, style }: { thing: ThingName; text: string; /** For TalkBack. */ label?: string; tone: Tone; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const { c, t } = useTheme();
  const look = toneOf(c, tone);
  const inside = (
    <>
      <Thing name={thing} size={24} style={styles.pillThing} />
      <Text numberOfLines={1} style={[t.button, { fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>{text}</Text>
    </>
  );
  const box = [styles.pill, { backgroundColor: look.tint, borderColor: look.border }, style];
  if (!onPress) return <View accessible accessibilityLabel={label} style={box}>{inside}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={7} onPress={onPress} style={({ pressed }) => [box, pressed && { opacity: 0.7 }]}>
      {inside}
    </Pressable>
  );
}

/** What the turtle says. The tail points down to him, or to the left or right. */
export function Bubble({ children, tail = 'down', at = 56, style }: { children: React.ReactNode; tail?: 'down' | 'left' | 'none'; /** Where the tail is, from the left or the top. */ at?: number; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={style}>
      <View style={[styles.bubble, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>{children}</View>
      {tail === 'none' ? null : (
        <Svg width={26} height={18} viewBox="0 0 26 18" style={[styles.tail, tail === 'down' ? { left: at, bottom: -13 } : { top: at, left: -17, transform: [{ rotate: '90deg' }] }]}>
          <Path d="M1 0L13 16L25 0" fill={c.glass} stroke={c.glassBorder} strokeWidth={2} strokeLinejoin="round" />
        </Svg>
      )}
    </View>
  );
}

/** The large card at the top of a screen, with the turtle standing in its corner. */
export function Hero({ tone, children, art, style }: { tone: Tone; children: React.ReactNode; art?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const look = toneOf(c, tone);
  return (
    <View style={[styles.hero, { backgroundColor: look.tint, borderColor: look.border }, style]}>
      <View style={styles.heroWords}>{children}</View>
      {art ? <View pointerEvents="none" style={styles.heroArt}>{art}</View> : null}
    </View>
  );
}

/** A heading between two parts of a screen, with something small on the right. */
export function Part({ title, right, style }: { title: string; right?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c, t } = useTheme();
  return (
    <View style={[styles.part, style]}>
      <Text accessibilityRole="header" style={[t.heading, { flex: 1, fontSize: 20, lineHeight: 26, color: c.textPrimary }]}>{title}</Text>
      {right}
    </View>
  );
}

/** A drawing on a soft square, at the start of a row. */
export function ThingTile({ name, tone = 'mint', size = 44, off = false }: { name: ThingName; tone?: Tone; size?: number; off?: boolean }) {
  const { c } = useTheme();
  const look = toneOf(c, tone);
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: off ? c.tint : look.tint, alignItems: 'center', justifyContent: 'center' }}>
      <Thing name={name} size={size * 0.72} style={off ? { opacity: 0.45 } : undefined} />
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, borderRadius: 17, borderWidth: 2, paddingLeft: 5, paddingRight: 11 },
  pillThing: { marginVertical: -4 },
  bubble: { borderRadius: 24, borderWidth: 2, padding: space.base },
  tail: { position: 'absolute' },
  hero: { borderRadius: 26, borderWidth: 2, minHeight: 148, flexDirection: 'row', overflow: 'hidden' },
  heroWords: { flex: 1, padding: space.base, paddingLeft: space.lg, justifyContent: 'center', gap: 2 },
  heroArt: { alignSelf: 'flex-end', justifyContent: 'flex-end', paddingRight: 6 },
  part: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
