import React, { memo, useEffect, useId } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { useMotionOn } from '@/components/Motion';
import { useTheme } from '@/theme';

import { poseOf, thingOf, type Drawing, type Pose, type Shape, type ThingName } from './art';
import { PAINT, SKINS, paint, type SkinId } from './skins';
import { useSkin } from './useSkin';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** One shape of a drawing. */
function Piece({ s, skin }: { s: Shape; skin: SkinId }) {
  const [color, path, ink, line] = s;
  const fill = paint(color, SKINS[skin]);
  if (line || (color === 'none' && ink)) return <Path d={path} fill="none" stroke={color === 'none' ? PAINT.ink : fill} strokeWidth={ink} strokeLinecap="round" strokeLinejoin="round" />;
  return ink ? <Path d={path} fill={fill} stroke={PAINT.ink} strokeWidth={ink} strokeLinejoin="round" strokeLinecap="round" /> : <Path d={path} fill={fill} />;
}

/** The shield in front of him, as full as what is left of the day. It comes down from full once, so you see what it means. */
function Draining({ d, s, skin, level, empty }: { d: Drawing; s: Shape; skin: SkinId; level: number; empty: string }) {
  const motion = useMotionOn();
  const id = `drain${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [top, bottom] = d.drain!;
  const at = useSharedValue(motion ? 1 : level);
  useEffect(() => {
    at.value = motion ? withDelay(250, withTiming(level, { duration: 1100, easing: Easing.out(Easing.cubic) })) : level;
  }, [level, motion, at]);
  const fill = useAnimatedProps(() => ({ y: top + (bottom - top) * (1 - at.value), height: (bottom - top) * at.value + 40 }));
  return (
    <>
      <Defs>
        <ClipPath id={id}>
          <Path d={s[1]} />
        </ClipPath>
      </Defs>
      {s[0] === 'front' ? <Path d={s[1]} fill={empty} /> : null}
      <G clipPath={`url(#${id})`}>
        <AnimatedRect x={0} width={d.w} fill={paint(s[0], SKINS[skin])} animatedProps={fill} />
      </G>
    </>
  );
}

const Art = memo(function Art({ d, width, height, skin, drain, empty }: { d: Drawing; width: number; height: number; skin: SkinId; drain?: number; empty: string }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${d.w} ${d.h}`}>
      {d.p.map((s, i) => (drain !== undefined && d.drain && (s[0] === 'front' || s[0] === 'frontLight') ? <Draining key={i} d={d} s={s} skin={skin} level={Math.min(1, Math.max(0, drain))} empty={empty} /> : <Piece key={i} s={s} skin={skin} />))}
    </Svg>
  );
});

/** How he moves: breathing along (4 s in, 4 s out), idling, running, or one jump when he comes on. */
export type Move = 'breathe' | 'idle' | 'run' | 'hop' | 'pop';
const HALF_BREATH = 4000;

/**
 * The turtle (docs/TURTLE.md): he guards your apps with the shield he carries on
 * his back. A picture, so the words next to him say the same for TalkBack. With
 * "Remove animations" on he stands still.
 */
export default function Turtle({ pose, height, skin, move, drain, delay = 0, style }: { pose: Pose; height: number; /** Another shell than the one that was chosen. */ skin?: SkinId; move?: Move; /** 0–1: what is left in his shield. */ drain?: number; delay?: number; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const mine = useSkin();
  const motion = useMotionOn();
  const d = poseOf(pose);
  const width = (height * d.w) / d.h;
  const x = useSharedValue(0);
  const come = useSharedValue(motion && (move === 'pop' || move === 'hop') ? 0 : 1);
  useEffect(() => {
    if (!motion || !move) {
      x.value = 0;
      come.value = 1;
      return;
    }
    const wave = (ms: number) => withRepeat(withSequence(withTiming(1, { duration: ms, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: ms, easing: Easing.inOut(Easing.sin) })), -1);
    if (move === 'breathe') x.value = wave(HALF_BREATH);
    else if (move === 'idle') x.value = wave(1500);
    else if (move === 'run') x.value = wave(230);
    else come.value = withDelay(delay, withSpring(1, move === 'hop' ? { damping: 7, stiffness: 130, mass: 0.7 } : { damping: 11, stiffness: 150 }));
    return () => {
      cancelAnimation(x);
      cancelAnimation(come);
    };
  }, [motion, move, delay, x, come]);
  const moves = useAnimatedStyle(() => {
    switch (move) {
      case 'breathe':
        return { transform: [{ translateY: -height * 0.018 * x.value }, { scaleX: 1 + 0.012 * x.value }, { scaleY: 1 + 0.045 * x.value }] };
      case 'idle':
        return { transform: [{ translateY: -height * 0.012 * x.value }, { rotate: `${-0.9 + 1.8 * x.value}deg` }] };
      case 'run':
        return { transform: [{ translateY: -height * 0.06 * x.value }, { rotate: `${-3 + 6 * x.value}deg` }] };
      case 'hop':
        return { opacity: Math.min(1, come.value * 2), transform: [{ translateY: height * 0.35 * (1 - come.value) }, { scaleY: 0.8 + 0.2 * come.value }] };
      case 'pop':
        return { opacity: Math.min(1, come.value * 2), transform: [{ scale: 0.6 + 0.4 * come.value }] };
      default:
        return {};
    }
  }, [move, height]);
  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ width, height, transformOrigin: 'bottom' }, moves, style]}>
      <Art d={d} width={width} height={height} skin={skin ?? mine} empty={c.drained} {...(drain === undefined ? {} : { drain })} />
    </Animated.View>
  );
}

/** A thing of the game: a shell, a flame, a medal. */
export const Thing = memo(function Thing({ name, size = 24, skin = 'classic', style }: { name: ThingName; size?: number; skin?: SkinId; style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ width: size, height: size }, style]}>
      <Art d={thingOf(name)} width={size} height={size} skin={skin} empty="none" />
    </View>
  );
});
