import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';

/** The background of version Eenvoudig: one soft glow at the top, violet while the apps are closed. */
export default function Glow({ violet = false, children }: { violet?: boolean; children: React.ReactNode }) {
  const { c } = useTheme();
  const color = violet ? '#7C5CFF' : c.glowSky;
  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id="glow-top" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={violet ? 0.55 : 0.34} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx="50%" cy={violet ? '18%' : '0%'} rx="100%" ry={violet ? '58%' : '42%'} fill="url(#glow-top)" />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
