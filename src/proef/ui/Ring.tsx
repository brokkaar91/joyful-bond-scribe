import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { numberSize } from '@/lib/format';
import { useTheme } from '@/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const BOX = 208;
const R = 88;
const ROUND = 2 * Math.PI * R;

/** The big ring: `share` of it is filled, from the top, clockwise. */
export default function Ring({
  size,
  share,
  tone,
  value,
  caption,
  children,
}: {
  size: number;
  share: number;
  tone: 'mint' | 'violet' | 'amber' | 'calm';
  value?: string;
  caption?: string;
  children?: React.ReactNode;
}) {
  const { c, t, reducedMotion } = useTheme();
  const to = Math.max(0, Math.min(1, share));
  const at = useSharedValue(reducedMotion ? to : 0);
  useEffect(() => {
    at.value = reducedMotion ? to : withTiming(to, { duration: 600 });
  }, [at, to, reducedMotion]);
  const animated = useAnimatedProps(() => ({ strokeDashoffset: ROUND * (1 - at.value) }));
  const [from, end] = { mint: ['#38BDF8', '#34D399'], violet: ['#C77DFF', '#6F6BFF'], amber: [c.amber, c.amber], calm: ['#38BDF8', '#34D399'] }[tone];
  const wide = size * 0.7;
  return (
    <View
      accessible={value !== undefined}
      accessibilityLabel={value ? `${value} ${caption ?? ''}` : undefined}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${BOX} ${BOX}`} style={StyleSheet.absoluteFill}>
        <Defs>
          {/* The arc is drawn from the right and turned a quarter, so this runs top to bottom on screen. */}
          <LinearGradient id={`ring-${tone}`} x1="0" y1="0" x2="1" y2="0.4">
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={end} />
          </LinearGradient>
        </Defs>
        <Circle cx={104} cy={104} r={R} stroke={tone === 'amber' ? c.amberTint : 'rgba(255,255,255,0.10)'} strokeWidth={15} fill="none" />
        {to > 0 ? (
          <AnimatedCircle
            cx={104}
            cy={104}
            r={R}
            stroke={`url(#ring-${tone})`}
            strokeWidth={15}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${ROUND} ${ROUND}`}
            animatedProps={animated}
            transform="rotate(-90 104 104)"
          />
        ) : null}
      </Svg>
      {children ?? (
        <View style={{ width: wide, alignItems: 'center' }}>
          <Text
            numberOfLines={1}
            style={[t.display, { fontSize: numberSize(value ?? '', size * 0.21, 6), lineHeight: size * 0.25, color: tone === 'amber' ? c.amber : c.textPrimary }]}
          >
            {value}
          </Text>
          {caption ? (
            <Text numberOfLines={2} style={[t.body, { fontSize: 15, lineHeight: 20, textAlign: 'center', color: c.textSecondary }]}>{caption}</Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

/** The small ring at the end of a row. */
export function MiniRing({ share, low }: { share: number; low: boolean }) {
  const { c } = useTheme();
  const round = 2 * Math.PI * 9;
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={9} stroke="rgba(255,255,255,0.14)" strokeWidth={4} fill="none" />
      {share > 0 ? (
        <Circle
          cx={12}
          cy={12}
          r={9}
          stroke={low ? c.amber : c.accent}
          strokeWidth={4}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${round * Math.min(1, share)} ${round}`}
          transform="rotate(-90 12 12)"
        />
      ) : null}
    </Svg>
  );
}
