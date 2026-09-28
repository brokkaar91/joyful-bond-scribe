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
export default function StrictShield({
  progress = 1,
  size = 110,
  children,
}: {
  progress?: number;
  size?: number;
  children?: React.ReactNode;
}) {
  const height = (size * 366) / 312;
  const p = Math.min(1, Math.max(0, progress));
  return (
    <View style={{ width: size, height }}>
      <Svg width={size} height={height} viewBox="-20 -20 312 366">
        <Defs>
          <LinearGradient id="ss-grad" x1="20" y1="20" x2="252" y2="306" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#6F6BFF" />
            <Stop offset="0.5" stopColor="#9A5CF6" />
            <Stop offset="1" stopColor="#C77DFF" />
          </LinearGradient>
        </Defs>
        <Path d={SHIELD} fill="#7C6CFF" fillOpacity={0.18} stroke="rgba(255,255,255,0.12)" strokeWidth={30} strokeLinejoin="round" />
        <Path
          d={SHIELD}
          fill="none"
          stroke="url(#ss-grad)"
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
