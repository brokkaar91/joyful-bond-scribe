import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import { useMotionOn } from '@/components';
import { tr } from '@/i18n';
import { weekdayLetter } from '@/lib/format';
import { useTheme } from '@/theme';
import { Turtle } from '@/turtle';

import type { PlayNow } from './usePlay';
import { runnerName } from './words';

/** In the drawing: two lanes over the beach, from the left to the finish. */
const W = 360;
const H = 210;
const START = 34;
const FINISH = 306;
const LANES = { hare: 104, me: 166 } as const;

/**
 * The race of this week over the beach: the hare above, the turtle below. How
 * far each is follows from the shells against what the first one needs to win,
 * and the flags along the way are the days.
 */
export default function Track({ play }: { play: PlayNow }) {
  const { c, t, isNight } = useTheme();
  const [width, setWidth] = useState(0);
  const k = width / W;
  const hare = play.race.find((r) => r.id === 'hare')!.shells;
  // The finish is what the hare will have on Sunday night; past it there is more beach.
  const goal = Math.max(play.game.hare, play.mine, hare, 1);
  const label = tr('You have {mine} shells, {name} has {his}', { mine: play.mine, name: runnerName('hare', play.name), his: hare });
  const [sky, sea, wave, sand, wet] = isNight ? ['#12324C', '#0F4B63', '#1A6B80', '#5A4A37', '#6C5A44'] : ['#DDF5FF', '#8FE0EA', '#BFF0F2', '#FBE5B4', '#F3D596'];
  return (
    <View accessible accessibilityLabel={label} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[styles.frame, { borderColor: c.glassBorder, height: width > 0 ? H * k : undefined, aspectRatio: width > 0 ? undefined : W / H }]}>
      {width > 0 ? (
        <>
          <Svg width={width} height={H * k} viewBox={`0 0 ${W} ${H}`}>
            <Rect width={W} height={H} fill={sky} />
            {isNight ? <Circle cx={306} cy={26} r={13} fill="#FFE38A" /> : <Circle cx={306} cy={26} r={15} fill="#F8CB3A" />}
            <Path d="M0 46C40 38 70 54 110 46C150 38 180 54 220 46C260 38 300 54 360 44V90H0Z" fill={sea} />
            <Path d="M0 62C40 56 70 68 110 62C150 56 180 68 220 62C260 56 300 68 360 60V78C300 84 260 74 220 78C180 84 150 72 110 78C70 84 40 72 0 78Z" fill={wave} />
            <Path d="M0 76C50 66 90 82 140 74C200 66 250 82 360 70V210H0Z" fill={sand} />
            <Path d="M0 134C90 124 180 140 360 126V134C200 146 90 134 0 143Z" fill={wet} />
            {Array.from({ length: 7 }, (_, i) => {
              const x = START + ((FINISH - START) * (i + 1)) / 7;
              return <Circle key={i} cx={x} cy={LANES.me + 14} r={3.4} fill={i < play.weekday ? '#8FDB12' : wet} />;
            })}
            <Ellipse cx={20} cy={194} rx={9} ry={3} fill={wet} />
            <Ellipse cx={338} cy={150} rx={8} ry={2.6} fill={wet} />
            <Path d="M314 60V192" stroke="#10243E" strokeWidth={6.5} strokeLinecap="round" />
            <Path d="M314 60V192" stroke="#C98A4B" strokeWidth={3} strokeLinecap="round" />
            {Array.from({ length: 12 }, (_, i) => <Rect key={i} x={318 + (i % 2) * 7} y={62 + Math.floor(i / 2) * 7} width={7} height={7} fill={(Math.floor(i / 2) + i) % 2 ? '#FFFFFF' : '#10243E'} />)}
          </Svg>
          {Array.from({ length: 7 }, (_, i) => (
            <Text key={i} allowFontScaling={false} style={[t.caption, styles.day, { fontSize: 11 * k, lineHeight: 14 * k, width: 16 * k, left: (START + ((FINISH - START) * (i + 1)) / 7 - 8) * k, top: (LANES.me + 20) * k, color: isNight ? '#F4FBFF' : '#6B5320' }]}>{weekdayLetter((i + 1) % 7)}</Text>
          ))}
          <Runner x={START + (FINISH - START - 26) * (hare / goal)} y={LANES.hare} k={k} delay={300}>
            {play.mood === 'sleep' ? <Turtle pose="hareSleep" height={36 * k} skin="classic" move="breathe" /> : <Turtle pose="hareRun" height={58 * k} skin="classic" move="run" />}
          </Runner>
          <Runner x={START + (FINISH - START - 26) * (play.mine / goal)} y={LANES.me} k={k} delay={600}>
            <Turtle pose="run" height={56 * k} move="run" />
          </Runner>
        </>
      ) : null}
    </View>
  );
}

/** Someone on the beach, standing at `y`, who runs to where he is when the screen opens. */
function Runner({ x, y, k, delay, children }: { x: number; y: number; k: number; delay: number; children: React.ReactNode }) {
  const motion = useMotionOn();
  const at = useSharedValue(motion ? 0 : 1);
  useEffect(() => {
    at.value = motion ? withDelay(delay, withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.cubic) })) : 1;
  }, [motion, delay, at]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: (START + (x - START) * at.value) * k }] }));
  // His feet on the line, and the middle of him on the spot.
  return (
    <Animated.View style={[styles.runner, { width: 70 * k, left: -35 * k, bottom: (H - y) * k }, move]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 24, borderWidth: 2, overflow: 'hidden' },
  runner: { position: 'absolute', alignItems: 'center' },
  day: { position: 'absolute', textAlign: 'center' },
});
