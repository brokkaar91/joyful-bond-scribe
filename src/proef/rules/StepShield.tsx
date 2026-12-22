import React from 'react';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { SHIELD } from '@/components/BreathingShield';

/** The shield of a step on the tab Rules: a pause in it, and fuller with every step; full it is a lock. */
export default function StepShield({ fill, size = 38 }: { fill: 0 | 0.5 | 1; size?: number }) {
  const id = `step-${fill * 2}`;
  return (
    <Svg width={size} height={size * 1.2} viewBox="0 0 272 326" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id={id} x1="20" y1="20" x2="252" y2="306" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#6F6BFF" />
          <Stop offset="0.5" stopColor="#9A5CF6" />
          <Stop offset="1" stopColor="#C77DFF" />
        </LinearGradient>
        <ClipPath id={`${id}-clip`}>
          <Rect x="0" y={326 - 306 * fill} width="272" height="326" />
        </ClipPath>
      </Defs>
      <Path d={SHIELD} fill="#0B1020" stroke={`url(#${id})`} strokeWidth={28} strokeLinejoin="round" />
      {fill > 0 ? (
        <G clipPath={`url(#${id}-clip)`}>
          <Path d={SHIELD} fill={`url(#${id})`} />
        </G>
      ) : null}
      {fill < 1 ? (
        <Path d="M111 128v74M161 128v74" stroke="#F1EDFF" strokeWidth={30} strokeLinecap="round" />
      ) : (
        <>
          <Rect x="86" y="150" width="100" height="72" rx="14" fill="#F1EDFF" />
          <Path d="M106 150v-20a30 30 0 0 1 60 0v20" fill="none" stroke="#F1EDFF" strokeWidth={18} />
        </>
      )}
    </Svg>
  );
}
