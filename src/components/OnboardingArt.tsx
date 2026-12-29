import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { formatDecimal } from '@/lib/format';
import { useTheme } from '@/theme';
import { tr } from '@/i18n';
import { Thing, Turtle } from '@/turtle';

import AppIcon from './AppIcon';
import { Reveal, useMotionOn } from './Motion';

/** The pictures of the setup (docs/TURTLE.md). With "Remove animations" on they are simply finished. */

// ------------------------------------------------------------------ welcome: the apps come at you, until he steps in

/** Where each app hangs around him, as angle and distance (1 is the edge of the round). */
const AROUND = [[-152, 1.08], [-112, 1.12], [-68, 1.12], [-28, 1.08], [158, 1.06], [22, 1.06]] as const;

function PushedApp({ pkg, label, size, i, play }: { pkg: string; label: string; size: number; i: number; play: boolean }) {
  const motion = useMotionOn();
  const on = play && motion;
  const out = useSharedValue(on ? 0 : 1);
  const float = useSharedValue(0);
  useEffect(() => {
    if (!on) {
      out.value = 1;
      return;
    }
    // They crowd in the middle first; when he jumps in between, they fly off.
    out.value = withDelay(950, withSpring(1, { damping: 9, stiffness: 110, mass: 0.8 }));
  }, [on, out]);
  useEffect(() => {
    if (!motion) return;
    float.value = withDelay(2000 + i * 260, withRepeat(withSequence(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.sin) })), -1));
  }, [motion, i, float]);
  const [angle, far] = AROUND[i % AROUND.length]!;
  const icon = size * 0.19;
  const x = Math.cos((angle * Math.PI) / 180) * (size / 2) * far;
  const y = Math.sin((angle * Math.PI) / 180) * (size / 2) * far * 0.86;
  const style = useAnimatedStyle(() => {
    const k = 0.26 + 0.74 * out.value;
    return { transform: [{ translateX: x * k }, { translateY: y * k - 5 * float.value }, { rotate: `${(i % 2 ? 7 : -7) * out.value}deg` }, { scale: 1.2 - 0.2 * out.value }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: size / 2 - icon / 2, top: size / 2 - icon / 2 }, style]}>
      <AppIcon packageName={pkg} label={label} size={icon} />
    </Animated.View>
  );
}

/** The promise in one picture: the apps pulled at you, and the turtle with his shield is in between now. */
export function GuardedApps({ apps, size, play }: { apps: { pkg: string; label: string }[]; size: number; play: boolean }) {
  const { c } = useTheme();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, alignSelf: 'center' }}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, backgroundColor: c.halo }]} />
      {apps.slice(0, AROUND.length).map((a, i) => <PushedApp key={a.pkg} {...a} size={size} i={i} play={play} />)}
      <View style={[StyleSheet.absoluteFill, styles.bottom]}>
        <View style={{ position: 'absolute', bottom: size * 0.035, width: size * 0.5, height: size * 0.07, borderRadius: size * 0.04, backgroundColor: c.shadow }} />
        <Turtle pose="guard" height={size * 0.84} move={play ? 'hop' : 'idle'} delay={play ? 850 : 0} style={{ marginBottom: size * 0.055 }} />
      </View>
    </View>
  );
}

// ------------------------------------------------------------------ the week that is on the phone already

const BAR_HEIGHTS = [0.62, 0.8, 0.55, 0.9, 0.7, 1, 0.76];

/** The week is there, but he looks over it until they say yes. */
export function HiddenWeek() {
  const { c, t } = useTheme();
  return (
    <View style={[styles.hiddenWeek, { borderColor: c.accentBorder, backgroundColor: c.accentTint }]} accessible accessibilityLabel={tr('Your week, hidden until you allow usage access')}>
      <View style={styles.bars}>
        {BAR_HEIGHTS.map((h, i) => (
          <View key={i} style={styles.barSlot}>
            <Reveal play kind="growY" delay={200 + i * 80} style={{ height: `${h * 100}%`, borderRadius: 10, backgroundColor: c.track }} />
          </View>
        ))}
      </View>
      <View style={styles.over}>
        <Turtle pose="peek" height={112} move="idle" />
        <View style={[styles.lockPill, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>
          <Thing name="lock" size={24} />
          <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>{tr('Hidden until you allow it')}</Text>
        </View>
      </View>
    </View>
  );
}

// ------------------------------------------------------------------ a life in squares

const GRID_COLUMNS = 10;
const GRID_GAP = 6;

/** One year. Only opacity and scale move: the properties Android animates on its own thread. */
function YearCell({ size, order, share, delay }: { size: number; /** Which of the years on the phone it is; -1: none. */ order: number; share: number; delay: number }) {
  const { c } = useTheme();
  const motion = useMotionOn();
  const fill = useSharedValue(motion && order >= 0 ? 0 : 1);
  useEffect(() => {
    if (order < 0 || !motion) return;
    fill.value = withDelay(delay + order * 110, withSpring(1, { damping: 10, stiffness: 170 }));
  }, [order, motion, delay, fill]);
  const look = useAnimatedStyle(() => ({ opacity: Math.min(1, fill.value * 2), transform: [{ scale: 0.4 + 0.6 * fill.value }] }));
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: c.track, overflow: 'hidden' }}>
      {share > 0 ? <Animated.View style={[{ position: 'absolute', right: 0, top: 0, bottom: 0, width: Math.round(share * size), backgroundColor: c.coral }, look]} /> : null}
    </View>
  );
}

/** One square for each year until 80; the last ones are the years on the phone, at this pace. */
export function YearsGrid({ total, phone, delay = 400 }: { total: number; phone: number; delay?: number }) {
  const count = Math.max(1, Math.round(total));
  const first = count - Math.min(count, Math.ceil(phone));
  // Real sizes, measured once it is laid out: never a percentage that Android rounds into one square less.
  const [width, setWidth] = useState(0);
  const size = width > 0 ? Math.floor((width - (GRID_COLUMNS - 1) * GRID_GAP) / GRID_COLUMNS) : 0;
  const cells = useMemo(() => Array.from({ length: count }, (_, i) => ({ order: i - first, share: i >= first ? Math.max(0, Math.min(1, phone - (count - 1 - i))) : 0 })), [count, first, phone]);
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.grid, size === 0 ? { minHeight: 240 } : null]}
      accessible
      accessibilityLabel={tr('{years} of your {total} years until 80 on your phone, at this pace.', { years: formatDecimal(phone), total: count })}
    >
      {size > 0 ? cells.map((cell, i) => <YearCell key={i} size={size} order={cell.order >= 0 ? cell.order : -1} share={cell.share} delay={delay} />) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bottom: { alignItems: 'center', justifyContent: 'flex-end' },
  hiddenWeek: { borderWidth: 2, borderRadius: 26, padding: 16, height: 206, justifyContent: 'flex-end', overflow: 'hidden' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, height: 150 },
  barSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  over: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 6 },
  lockPill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 2, borderBottomWidth: 4, paddingLeft: 8, paddingRight: 16, paddingVertical: 7, borderRadius: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
});
