import React, { useEffect } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { tr } from '@/i18n';
import { useTheme } from '@/theme';

import { thud, useMotionOn } from './Motion';
import { SHORT_SCREEN } from './PauseShield';
import type { ShieldTone } from './StrictShield';

/** The board, its edge, and the line inside it, in the color of the moment. */
const BOARD: Partial<Record<ShieldTone, [string, string, string]>> = {
  violet: ['#2A2160', '#8B7BFF', '#C4B5FD'],
  green: ['#0D3A2E', '#34D399', '#A7F3D0'],
  blue: ['#12355E', '#38BDF8', '#BAE6FD'],
};

/** Drawn in this size, and scaled. */
const W = 240;
const H = 158;

/**
 * The sign on the door of a shop: nothing left for today (Geoff, 2026-12-27:
 * "Gesloten bordje is goed als je op bent die dag"). It is hung up once, swings
 * to a stop, and with "Remove animations" on it simply hangs there.
 */
export default function ClosedSign({ tone = 'violet', caption, width, play }: { tone?: ShieldTone; /** Small, under "Closed": until when. */ caption?: string; width: number; play: boolean }) {
  const { t } = useTheme();
  const motion = useMotionOn() && play;
  const k = width / W;
  const [board, edge, line] = BOARD[tone] ?? BOARD.violet!;
  const drop = useSharedValue(motion ? 0 : 1);
  const swing = useSharedValue(0);
  useEffect(() => {
    if (!motion) return;
    drop.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) });
    const to = (deg: number, duration: number) => withTiming(deg, { duration, easing: Easing.inOut(Easing.sin) });
    swing.value = withDelay(300, withSequence(to(9, 260), to(-6, 380), to(4, 360), to(-2, 340), to(0, 320)));
    const timer = setTimeout(() => thud(), 360);
    return () => clearTimeout(timer);
  }, [motion, drop, swing]);
  // Around the nail, not around its own middle.
  const hang = useAnimatedStyle(() => ({
    opacity: Math.min(1, drop.value * 2),
    transform: [{ translateY: -36 * k * (1 - drop.value) }, { rotate: `${swing.value}deg` }],
  }));
  // As on the door of a shop, so in capitals in English.
  const word = tr('CLOSED');
  return (
    <Animated.View accessible accessibilityLabel={caption ? `${word}, ${caption}` : word} style={[{ width, height: H * k, transformOrigin: [width / 2, 12 * k, 0] }, hang]}>
      <Svg width={width} height={H * k} viewBox={`0 0 ${W} ${H}`} style={StyleSheet.absoluteFill}>
        <Path d="M58 54 120 12l62 42" fill="none" stroke="#C9D1E6" strokeWidth={3.5} strokeLinejoin="round" />
        <Circle cx={120} cy={12} r={6.5} fill="#E6EAF6" />
        <Rect x={4} y={50} width={232} height={104} rx={20} fill={board} stroke={edge} strokeWidth={4} />
        <Rect x={15} y={61} width={210} height={82} rx={12} fill="none" stroke={line} strokeOpacity={0.5} strokeWidth={2} />
      </Svg>
      <View style={[styles.words, { top: 61 * k, height: 82 * k, left: 21 * k, right: 21 * k }]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[t.display, { fontSize: 36 * k, lineHeight: 42 * k, color: '#F3F6FF' }]}>{word}</Text>
        {caption ? <Text numberOfLines={1} adjustsFontSizeToFit style={[t.bodyMedium, { fontSize: 17 * k, lineHeight: 23 * k, color: line }]}>{caption}</Text> : null}
      </View>
    </Animated.View>
  );
}

/** On the shield's screen, in the place of the shield and as high, so nothing under it moves. */
export function ClosedSignStage(props: { tone: ShieldTone; caption: string; play: boolean }) {
  const { height } = useWindowDimensions();
  const short = height < SHORT_SCREEN;
  const width = short ? 172 : height < 820 ? 238 : 262;
  return (
    <View style={[styles.stage, { minHeight: short ? 138 : height < 820 ? 190 : 216 }]}>
      <ClosedSign width={width} {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', justifyContent: 'center' },
  words: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
