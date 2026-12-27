import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';

/**
 * The emerald to sky gradient of the first button, filling whatever it is put in.
 * In a layer of its own: Android takes a percentage of a button without its padding, so the
 * gradient ended 48 dp early and the label looked off centre (Geoff, 2026-12-25).
 */
export default function ButtonFill({ radius }: { radius: number }) {
  const { c } = useTheme();
  const id = `fill${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={c.gradientFrom} />
            <Stop offset="1" stopColor={c.gradientTo} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" rx={radius} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
