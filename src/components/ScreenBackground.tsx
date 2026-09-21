import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';

/**
 * The Dawn background: #F6EEF4 with soft peach / lilac / mint radial gradients.
 * Night screens use #15122A with the same shapes, much dimmer.
 */
export default function ScreenBackground({ children }: { children: React.ReactNode }) {
  const { c, isNight } = useTheme();
  const o = isNight ? 0.18 : 0.75;

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id="bg-peach" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c.bgTintPeach} stopOpacity={o} />
            <Stop offset="1" stopColor={c.bgTintPeach} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="bg-lilac" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c.bgTintLilac} stopOpacity={o} />
            <Stop offset="1" stopColor={c.bgTintLilac} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="bg-mint" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c.bgTintMint} stopOpacity={o * 0.8} />
            <Stop offset="1" stopColor={c.bgTintMint} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx="12%" cy="8%" rx="55%" ry="26%" fill="url(#bg-peach)" />
        <Ellipse cx="95%" cy="30%" rx="50%" ry="28%" fill="url(#bg-lilac)" />
        <Ellipse cx="20%" cy="92%" rx="60%" ry="24%" fill="url(#bg-mint)" />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
