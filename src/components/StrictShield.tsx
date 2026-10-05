import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { OUTLINE, SHIELD } from './BreathingShield';

/**
 * The shield on the strict block screen. Its outline shows how far a wait has
 * come (`progress` 0–1, full when closed or done); inside it sits a lock, the
 * time left or a check. It follows the clock, not an animation, so it is the
 * same with "Remove animations" on (CLAUDE.md rule 7).
 */
const TONES = {
  violet: ['#6F6BFF', '#9A5CF6', '#C77DFF'],
  // A wait running out (SP4: the rim empties like an hourglass).
  amber: ['#F3B37A', '#F0A061', '#E8875A'],
  // A lock that opened (BS8).
  mint: ['#34D399', '#36C9C3', '#38BDF8'],
} as const;

export default function StrictShield({
  progress = 1,
  size = 110,
  tone = 'violet',
  solid = false,
  children,
}: {
  progress?: number;
  size?: number;
  tone?: keyof typeof TONES;
  /** A dark, closed body, for the doors that slide over an app (SP4). */
  solid?: boolean;
  children?: React.ReactNode;
}) {
  const height = (size * 366) / 312;
  const p = Math.min(1, Math.max(0, progress));
  const stops = TONES[tone];
  const id = `ss-grad-${tone}`;
  return (
    <View style={{ width: size, height }}>
      <Svg width={size} height={height} viewBox="-20 -20 312 366">
        <Defs>
          <LinearGradient id={id} x1="20" y1="20" x2="252" y2="306" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={stops[0]} />
            <Stop offset="0.5" stopColor={stops[1]} />
            <Stop offset="1" stopColor={stops[2]} />
          </LinearGradient>
        </Defs>
        <Path
          d={SHIELD}
          fill={solid ? '#1A1440' : '#7C6CFF'}
          fillOpacity={solid ? 1 : 0.18}
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={30}
          strokeLinejoin="round"
        />
        <Path
          d={SHIELD}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={30}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${OUTLINE} ${OUTLINE}`}
          strokeDashoffset={OUTLINE * (1 - p)}
        />
      </Svg>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', paddingBottom: '6%' },
});
