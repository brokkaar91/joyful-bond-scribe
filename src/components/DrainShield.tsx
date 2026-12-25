import React, { useEffect } from 'react';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useMotionOn } from './Motion';
import { SHIELD } from './shieldShape';

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const TOP = 20;
const HEIGHT = 286;

/**
 * The shield that empties during the day (Geoff, 2026-12-25), the same as on
 * the widget (src/widgets/drawings.ts): full in the morning, empty when the
 * time you gave yourself is used up. The number next to it says how much.
 */
export default function DrainShield({ share, color, height = 96 }: { share: number; color: string; height?: number }) {
  const motion = useMotionOn();
  const level = Math.min(1, Math.max(0, share));
  // It comes down from full once, so you see what it means.
  const at = useSharedValue(motion ? 1 : level);
  useEffect(() => {
    at.value = motion ? withTiming(level, { duration: 900, easing: Easing.out(Easing.cubic) }) : level;
  }, [level, motion, at]);
  const fill = useAnimatedProps(() => ({ y: TOP + HEIGHT * (1 - at.value), height: HEIGHT * at.value }));
  return (
    <Svg width={(height * 272) / 326} height={height} viewBox="0 0 272 326" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id="drain-line" x1="20" y1="20" x2="252" y2="306" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#6F6BFF" />
          <Stop offset="1" stopColor="#C77DFF" />
        </LinearGradient>
        <ClipPath id="drain-shape">
          <Path d={SHIELD} />
        </ClipPath>
      </Defs>
      <Path d={SHIELD} fill={color} fillOpacity={0.08} />
      <G clipPath="url(#drain-shape)">
        <AnimatedRect x={0} width={272} fill={color} fillOpacity={0.85} animatedProps={fill} />
      </G>
      <Path d={SHIELD} fill="none" stroke="url(#drain-line)" strokeWidth={20} strokeLinejoin="round" />
      <Rect x="95" y="116" width="32" height="98" rx="16" fill="#F1EDFF" />
      <Rect x="145" y="116" width="32" height="98" rx="16" fill="#F1EDFF" />
    </Svg>
  );
}
