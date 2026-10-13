import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/**
 * The emerald → sky gradient behind a button, drawn at the size the view really
 * has. An `<Svg width="100%">` on Android can keep the width of its first
 * layout when the parent grows afterwards, so the colour stopped short of the
 * label (Geoff, 2026-10-13: "de knop lijkt naar links te neigen"). Measuring
 * and passing pixels makes it follow every resize.
 */
export default function GradientFill({
  id,
  from,
  to,
  radius,
  horizontal = false,
}: {
  id: string;
  from: string;
  to: string;
  radius: number;
  horizontal?: boolean;
}) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize((s) => (s && s.w === width && s.h === height ? s : { w: width, h: height }));
      }}
    >
      {size ? (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2={horizontal ? '0' : '1'}>
              <Stop offset="0" stopColor={from} />
              <Stop offset="1" stopColor={to} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={size.w} height={size.h} rx={radius} fill={`url(#${id})`} />
        </Svg>
      ) : null}
    </View>
  );
}
