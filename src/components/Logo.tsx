import React from 'react';
import { Text, View, type TextStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';

/** The shield (assets/brand/mark.svg), in its own 272 × 326 box. */
const SHIELD =
  'M136 20 C172 42 210 54 246 56 C250 56 252 58 252 62 L252 160 C252 226 208 274 136 306 C64 274 20 226 20 160 L20 62 C20 58 22 56 26 56 C62 54 100 42 136 20 Z';

/** "Limit" in the wordmark, where a gradient is not possible. */
export const LIMIT_PURPLE = '#A98BFF';

/**
 * The ScreenLimit mark: a shield with a pause in it, in purple
 * (assets/brand, approved 2026-09-25).
 */
export default function Logo({ height = 26 }: { height?: number }) {
  const width = (height * 272) / 326;
  return (
    <Svg width={width} height={height} viewBox="0 0 272 326" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id="sl-shield" x1="20" y1="20" x2="252" y2="306" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#6F6BFF" />
          <Stop offset="0.5" stopColor="#9A5CF6" />
          <Stop offset="1" stopColor="#C77DFF" />
        </LinearGradient>
      </Defs>
      <Path d={SHIELD} fill="#7C6CFF" fillOpacity={0.12} stroke="url(#sl-shield)" strokeWidth={30} strokeLinejoin="round" />
      <Rect x="95" y="116" width="32" height="98" rx="16" fill="#F1EDFF" />
      <Rect x="145" y="116" width="32" height="98" rx="16" fill="#F1EDFF" />
    </Svg>
  );
}

/** The mark with the name: "Screen" in white, "Limit" in purple. */
export function LogoLockup({ height = 26, fontSize = 18, style }: { height?: number; fontSize?: number; style?: TextStyle }) {
  const { c, t } = useTheme();
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="ScreenLimit" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Logo height={height} />
      <Text style={[t.title, { fontSize, lineHeight: Math.round(fontSize * 1.2), color: c.textPrimary }, style]}>
        Screen<Text style={{ color: LIMIT_PURPLE }}>Limit</Text>
      </Text>
    </View>
  );
}
