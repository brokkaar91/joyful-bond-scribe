import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';

import { tr } from '@/i18n';
import { useTheme } from '@/theme';
import { toneOf, type Tone } from '@/theme/colors';
import { Thing, Turtle, type Pose, type ThingName } from '@/turtle';

import Icon from './Icon';
import { useMotionOn } from './Motion';

/**
 * The turtle on every shield (docs/TURTLE.md), in a round of light. He says why
 * it is here: he breathes along before an app opens, stands with his shield, is
 * asleep at night, or sits in his shell when nothing is left. With "Remove
 * animations" on he sits still, and only the number counts down (CLAUDE.md rule 7).
 */

/** Under this height (dp) everything has to fit in less. */
export const SHORT_SCREEN = 700;

/** One breath: 4 s in, 4 s out. */
const HALF_BREATH_S = 4;
/** The little blocks under the number. */
const BLOCKS = 8;

function useRound(): number {
  const { width, height } = useWindowDimensions();
  const room = height < SHORT_SCREEN ? 178 : height < 780 ? 232 : 272;
  return Math.min(room, width - 72);
}

const SPARK = 'M10 0C11 6 14 9 20 10C14 11 11 14 10 20C9 14 6 11 0 10C6 9 9 6 10 0Z';

/** The gold stars around him. They twinkle, one after the other. */
function Spark({ x, y, size, delay }: { x: number; y: number; size: number; delay: number }) {
  const { c } = useTheme();
  const motion = useMotionOn();
  const at = useSharedValue(1);
  useEffect(() => {
    if (!motion) return;
    at.value = withDelay(delay, withRepeat(withSequence(withTiming(0.35, { duration: 1100 }), withTiming(1, { duration: 1100 })), -1));
  }, [motion, delay, at]);
  const look = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * at.value, transform: [{ scale: 0.7 + 0.3 * at.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y }, look]}>
      <Svg width={size} height={size} viewBox="0 0 20 20"><Path d={SPARK} fill={c.gold} /></Svg>
    </Animated.View>
  );
}

/** His round, with the ground he is on. `swell`: it grows and shrinks with a breath. */
function Round({ size, tone, swell = false, sparks = false, children }: { size: number; tone: Tone; swell?: boolean; /** 'left': something hangs on the right already. */ sparks?: boolean | 'left'; children: React.ReactNode }) {
  const { c } = useTheme();
  const motion = useMotionOn();
  const breath = useSharedValue(0);
  useEffect(() => {
    if (!motion || !swell) return;
    const half = { duration: HALF_BREATH_S * 1000, easing: Easing.inOut(Easing.sin) };
    breath.value = withRepeat(withSequence(withTiming(1, half), withTiming(0, half)), -1);
  }, [motion, swell, breath]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: 0.94 + 0.08 * breath.value }] }));
  const color = tone === 'mint' ? c.halo : toneOf(c, tone).tint;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'flex-end' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, backgroundColor: color }, grow]} />
      <Svg width={size * 0.7} height={size * 0.1} viewBox="0 0 100 14" style={{ position: 'absolute', bottom: size * 0.045 }}><Ellipse cx={50} cy={7} rx={50} ry={7} fill={c.shadow} /></Svg>
      {children}
      {sparks ? (
        <>
          <Spark x={size * 0.02} y={size * 0.1} size={size * 0.1} delay={0} />
          <Spark x={size * 0.12} y={size * -0.02} size={size * 0.06} delay={500} />
          {sparks === 'left' ? null : <Spark x={size * 0.9} y={size * 0.2} size={size * 0.085} delay={900} />}
        </>
      ) : null}
    </View>
  );
}

/** Breathe along for `seconds`, then `onDone`. */
export function BreathingTurtle({ seconds, onDone, pose = 'breathe', tone = 'mint' }: { seconds: number; onDone: () => void; pose?: Pose; tone?: Tone }) {
  const { c, t } = useTheme();
  const size = useRound();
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

  const breathingIn = Math.floor((seconds - left) / HALF_BREATH_S) % 2 === 0;
  const full = left === 0 ? BLOCKS : Math.floor(((seconds - left) / seconds) * BLOCKS);
  const block = Math.min(24, (size * 0.72) / BLOCKS);
  return (
    <View accessible accessibilityRole="timer" accessibilityLabel={left === 0 ? tr('Well done.') : tr('{seconds} seconds left. Breathe along.', { seconds: left })} style={styles.stage}>
      <Round size={size} tone={tone} swell sparks>
        <Him pose={pose} size={size} breathes />
      </Round>
      <View style={styles.count}>
        {left === 0 ? (
          <Icon name="check" size={32} color={c.accent} strokeWidth={3.4} />
        ) : (
          <Text style={[t.numeric, { fontSize: 32, lineHeight: 38, minWidth: 66, textAlign: 'right', color: c.textPrimary }]}>{left < 100 ? tr('{n}s', { n: left }) : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</Text>
        )}
        <Text style={[t.bodyMedium, { fontSize: 17, lineHeight: 23, color: c.textSecondary }]}>{left === 0 ? tr('Well done.') : breathingIn ? tr('Breathe in…') : tr('Breathe out…')}</Text>
      </View>
      <View style={styles.blocks}>
        {Array.from({ length: BLOCKS }, (_, i) => <View key={i} style={{ width: block, height: 9, borderRadius: 5, backgroundColor: i < full ? c.accent : c.track }} />)}
      </View>
    </View>
  );
}

/** How large each pose is in the round, and how far from the ground: he always sits on it. */
const FIT: Partial<Record<Pose, { h: number; up: number }>> = { breathe: { h: 0.82, up: 0.07 }, guard: { h: 0.86, up: 0.06 }, hidden: { h: 0.78, up: 0.08 }, sleep: { h: 0.56, up: 0.08 }, tea: { h: 0.82, up: 0.07 }, read: { h: 0.82, up: 0.07 } };

function Him({ pose, size, breathes = false, drain }: { pose: Pose; size: number; breathes?: boolean; drain?: number }) {
  const { h, up } = FIT[pose] ?? { h: 0.84, up: 0.06 };
  return <Turtle pose={pose} height={size * h} move={breathes || pose === 'sleep' ? 'breathe' : 'idle'} {...(drain === undefined ? {} : { drain })} style={{ marginBottom: size * up }} />;
}

/** No countdown: closed for a while, for the night or for today. */
export function StandingTurtle({ pose, tone, thing = null, drain, sign, beside }: { pose: Pose; tone: Tone; thing?: ThingName | null; drain?: number; /** On a little sign on the door: "Closed", and until when. */ sign?: { title: string; text: string }; /** Next to him: the friend who has the key. */ beside?: React.ReactNode }) {
  const size = useRound();
  return (
    <View style={styles.stage}>
      <Round size={size} tone={tone} sparks={pose !== 'sleep' ? false : thing ? 'left' : true}>
        <Him pose={pose} size={size} {...(drain === undefined ? {} : { drain })} />
        {thing ? <Thing name={thing} size={size * 0.27} style={{ position: 'absolute', right: size * 0.02, top: size * 0.06 }} /> : null}
        {sign ? <Sign {...sign} width={size * 0.62} /> : null}
      </Round>
      {beside}
    </View>
  );
}

/** The sign on the door (Geoff, 2026-12-27: "Gesloten bordje is goed als je op bent die dag"). It swings once when it is hung up. */
function Sign({ title, text, width }: { title: string; text: string; width: number }) {
  const { t } = useTheme();
  const motion = useMotionOn();
  const swing = useSharedValue(0);
  useEffect(() => {
    if (!motion) return;
    swing.value = withDelay(250, withSequence(withTiming(1, { duration: 260 }), withTiming(-0.7, { duration: 420 }), withTiming(0.4, { duration: 380 }), withTiming(0, { duration: 340 })));
  }, [motion, swing]);
  const move = useAnimatedStyle(() => ({ transform: [{ rotate: `${-3 + 7 * swing.value}deg` }] }));
  return (
    <Animated.View style={[{ position: 'absolute', bottom: -2, width, transformOrigin: 'top' }, move]}>
      <Svg width={width} height={18} viewBox="0 0 100 18" preserveAspectRatio="none"><Path d="M18 18L50 1L82 18" fill="none" stroke="#10243E" strokeWidth={2.4} strokeLinejoin="round" /></Svg>
      <View style={styles.board}>
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[t.button, { fontSize: 21, lineHeight: 26, color: '#FFF6E6', textAlign: 'center' }]}>{title}</Text>
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[t.caption, { fontSize: 13, lineHeight: 16, color: '#FFE9C9', textAlign: 'center' }]}>{text}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', gap: 6 },
  count: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 38, marginTop: 4 },
  blocks: { flexDirection: 'row', gap: 5 },
  board: { backgroundColor: '#A66B33', borderColor: '#10243E', borderWidth: 3, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 },
});
