import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

/**
 * The ScreenLimit mark: a phone outline with a limit line and a fill that
 * stays below it (docs/DECISIONS.md).
 */
export default function Logo({ height = 26 }: { height?: number }) {
  const width = (height * 40) / 56;
  return (
    <Svg width={width} height={height} viewBox="0 0 40 56" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect x="6" y="4" width="28" height="48" rx="9" stroke="#F3F6FF" strokeWidth="4.5" fill="none" />
      <Rect x="11" y="30" width="18" height="16.5" rx="3.5" fill="#34D399" />
      <Path d="M1.5 22.5H38.5" stroke="#7DD3FC" strokeWidth="4.5" strokeLinecap="round" />
    </Svg>
  );
}
