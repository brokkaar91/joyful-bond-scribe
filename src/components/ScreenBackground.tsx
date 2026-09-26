import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';

/**
 * The Aurora background: near-black with three soft glows — sky top-left,
 * violet on the right, emerald at the bottom (docs/DECISIONS.md). At night the
 * glows are dimmed, because a bright screen in bed is what we want to avoid.
 */
export default function ScreenBackground({ children }: { children: React.ReactNode }) {
  const { c, isNight } = useTheme();
  const dim = isNight ? 0.5 : 1;

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id="bg-sky" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c.glowSky} stopOpacity={0.5 * dim} />
            <Stop offset="1" stopColor={c.glowSky} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="bg-violet" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c.glowViolet} stopOpacity={0.45 * dim} />
            <Stop offset="1" stopColor={c.glowViolet} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="bg-emerald" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c.glowEmerald} stopOpacity={0.4 * dim} />
            <Stop offset="1" stopColor={c.glowEmerald} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx="8%" cy="0%" rx="70%" ry="38%" fill="url(#bg-sky)" />
        <Ellipse cx="100%" cy="38%" rx="60%" ry="42%" fill="url(#bg-violet)" />
        <Ellipse cx="15%" cy="100%" rx="75%" ry="40%" fill="url(#bg-emerald)" />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
