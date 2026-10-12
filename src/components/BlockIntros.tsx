import React, { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Stop, Circle } from 'react-native-svg';

import { useTheme } from '@/theme';

import AppIcon from './AppIcon';
import Icon from './Icon';
import { thud } from './Motion';
import StrictShield from './StrictShield';

/**
 * The moments that open the block screens (docs/DECISIONS.md, 2026-10-05; the
 * canvas pages "SP4 uitgewerkt" and "Alle blokschermen spectaculair"). Each is
 * drawn on an IntroStage (src/components/Motion.tsx) or in place, and only
 * runs when `play` is true; otherwise it shows its last frame.
 */

// ------------------------------------------------------------------ SP4 · the shield closes over the app like doors

export const DOORS_CLOSE_MS = 1300;

export function DoorsShield({
  play,
  size,
  packageName,
  label,
  children,
}: {
  play: boolean;
  size: number;
  packageName: string;
  label: string;
  children?: React.ReactNode;
}) {
  const height = (size * 366) / 312;
  const p = useSharedValue(play ? 0 : 1);
  const seal = useSharedValue(play ? 0 : 1);

  useEffect(() => {
    if (!play) return;
    p.value = withDelay(200, withTiming(1, { duration: DOORS_CLOSE_MS - 200, easing: Easing.inOut(Easing.cubic) }));
    seal.value = withDelay(DOORS_CLOSE_MS, withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }));
    const timer = setTimeout(() => thud(true), DOORS_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [play, p, seal]);

  const left = useAnimatedStyle(() => ({ transform: [{ translateX: -size * 1.05 * (1 - p.value) }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: size * 1.05 * (1 - p.value) }] }));
  const icon = useAnimatedStyle(() => ({ opacity: p.value > 0.85 ? 0 : 1 - p.value * 0.6 }));
  const sealed = useAnimatedStyle(() => ({ opacity: seal.value > 0 ? 1 : 0 }));
  const flash = useAnimatedStyle(() => ({ opacity: seal.value > 0 ? 0.9 * (1 - seal.value) : 0, transform: [{ scale: 0.6 + seal.value }] }));

  return (
    <View style={{ width: size, height }}>
      {play ? (
        <>
          <Animated.View style={[styles.doorsIcon, { top: height * 0.27, left: size * 0.29 }, icon]}>
            <AppIcon packageName={packageName} label={label} size={size * 0.42} />
          </Animated.View>
          <Animated.View style={[styles.half, { width: size / 2, height, left: 0 }, left]}>
            <StrictShield size={size} solid />
          </Animated.View>
          <Animated.View style={[styles.half, { width: size / 2, height, left: size / 2 }, right]}>
            <View style={{ marginLeft: -size / 2 }}>
              <StrictShield size={size} solid />
            </View>
          </Animated.View>
          <Animated.View pointerEvents="none" style={[styles.flash, { width: size * 1.4, height: size * 1.4, borderRadius: size * 0.7, left: -size * 0.2, top: height / 2 - size * 0.7 }, flash]} />
        </>
      ) : null}
      <Animated.View style={[StyleSheet.absoluteFill, play ? sealed : null]}>
        <StrictShield size={size} solid={play}>
          {children}
        </StrictShield>
      </Animated.View>
    </View>
  );
}

/**
 * After the moment, the stage's picture rises and shrinks towards where the
 * screen's own shield sits, while the stage fades (SP4 step 2).
 */
export function LiftAway({ play, at, children }: { play: boolean; at: number; children: React.ReactNode }) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (play) p.value = withDelay(at, withTiming(1, { duration: 650, easing: Easing.inOut(Easing.cubic) }));
  }, [play, at, p]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -230 * p.value }, { scale: 1 - 0.45 * p.value }] }));
  return <Animated.View style={[styles.center, style]}>{children}</Animated.View>;
}

// ------------------------------------------------------------------ BS2/BS3 · the feed brakes (day) or the moon comes up (night)

const CARDS = 22;
const CARD_H = 64;
const CARD_GAP = 8;

function Skeleton({ i }: { i: number }) {
  const tints = ['rgba(167,139,250,0.35)', 'rgba(110,231,183,0.3)', 'rgba(243,179,122,0.3)'];
  return (
    <View style={styles.skel}>
      <View style={[styles.skelThumb, { backgroundColor: tints[i % 3] }]} />
      <View style={styles.skelLines}>
        <View style={[styles.skelLine, { width: `${60 + ((i * 17) % 35)}%` }]} />
        <View style={[styles.skelLine, { width: `${35 + ((i * 11) % 30)}%`, opacity: 0.6 }]} />
      </View>
    </View>
  );
}

export function FeedBrake({ play, night }: { play: boolean; night: boolean }) {
  const travel = (CARDS - 3) * (CARD_H + CARD_GAP);
  const scroll = useSharedValue(0);
  const stop = useSharedValue(0);
  const rise = useSharedValue(0);

  useEffect(() => {
    if (!play) return;
    if (night) {
      scroll.value = withTiming(1, { duration: 1500, easing: Easing.in(Easing.quad) });
      rise.value = withDelay(500, withTiming(1, { duration: 1800, easing: Easing.out(Easing.cubic) }));
    } else {
      // Racing on, like the thumb did, then braking hard to a stop.
      scroll.value = withTiming(1, { duration: 2000, easing: Easing.bezier(0.1, 0.75, 0.25, 1) });
      stop.value = withDelay(1900, withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }));
      const timer = setTimeout(() => thud(false), 2100);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [play, night, scroll, stop, rise]);

  const strip = useAnimatedStyle(() =>
    night
      ? { opacity: 1 - scroll.value, transform: [{ translateY: -400 * scroll.value }] }
      : { transform: [{ translateY: -travel * scroll.value }] },
  );
  const line = useAnimatedStyle(() => ({ opacity: stop.value, transform: [{ scaleX: stop.value }] }));
  const shield = useAnimatedStyle(() => ({ opacity: stop.value, transform: [{ scale: 1.8 - 0.8 * stop.value }] }));
  const moon = useAnimatedStyle(() => ({ transform: [{ translateY: 220 * (1 - rise.value) }] }));
  const sky = useAnimatedStyle(() => ({ opacity: rise.value }));
  const stars = useMemo(() => Array.from({ length: 28 }, (_, i) => ({ left: (i * 97 + 13) % 296, top: (i * i * 7 + i * 23) % 210 })), []);

  return (
    <View style={styles.reel}>
      {night ? (
        <Animated.View style={[StyleSheet.absoluteFill, sky]}>
          {stars.map((s, i) => (
            <View key={i} style={[styles.dot, { left: s.left, top: s.top, opacity: 0.3 + ((i * 7) % 6) / 10 }]} />
          ))}
        </Animated.View>
      ) : null}
      <Animated.View style={[styles.strip, strip]}>
        {Array.from({ length: CARDS }, (_, i) => (
          <Skeleton key={i} i={i} />
        ))}
      </Animated.View>
      {night ? (
        <Animated.View style={[styles.moon, moon]}>
          <Svg width={120} height={120}>
            <Defs>
              <RadialGradient id="moon" cx="38%" cy="36%" r="70%">
                <Stop offset="0" stopColor="#FFF6E5" />
                <Stop offset="0.55" stopColor="#F3D9A8" />
                <Stop offset="1" stopColor="#C9A46A" />
              </RadialGradient>
            </Defs>
            <Circle cx={60} cy={60} r={56} fill="url(#moon)" />
          </Svg>
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <Svg width={44} height={52} viewBox="-20 -20 312 366">
              <Path d={SHIELD_PATH} fill="rgba(138,106,58,0.18)" stroke="#8A6A3A" strokeWidth={30} strokeLinejoin="round" />
            </Svg>
          </View>
        </Animated.View>
      ) : (
        <>
          <Animated.View style={[styles.brakeLine, line]} />
          <Animated.View style={[styles.brakeShield, shield]}>
            <StrictShield size={52} solid>
              <Icon name="lock" size={18} color="#F1EDFF" strokeWidth={2.4} />
            </StrictShield>
          </Animated.View>
        </>
      )}
    </View>
  );
}

const SHIELD_PATH =
  'M136 20 C172 42 210 54 246 56 C250 56 252 58 252 62 L252 160 C252 226 208 274 136 306 C64 274 20 226 20 160 L20 62 C20 58 22 56 26 56 C62 54 100 42 136 20 Z';

// ------------------------------------------------------------------ BS6 · the AI spark turns into your own idea

export function SparkToBulb({ play }: { play: boolean }) {
  const { c } = useTheme();
  const spark = useSharedValue(0);
  const bulb = useSharedValue(0);
  useEffect(() => {
    if (!play) return;
    spark.value = withSequence(
      withTiming(1, { duration: 500, easing: Easing.out(Easing.back(2)) }),
      withDelay(500, withTiming(2, { duration: 600, easing: Easing.in(Easing.cubic) })),
    );
    bulb.value = withDelay(1300, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [play, spark, bulb]);

  const sparkStyle = useAnimatedStyle(() => {
    const v = spark.value;
    const out = Math.max(0, v - 1);
    return {
      opacity: v <= 1 ? v : 1 - out,
      transform: [{ scale: v <= 1 ? 0.3 + 0.8 * v : 1.1 - 0.9 * out }, { rotate: `${-40 + 60 * Math.min(v, 1) + 120 * out}deg` }],
    };
  });
  const shieldStyle = useAnimatedStyle(() => ({ opacity: bulb.value, transform: [{ scale: 0.6 + 0.4 * bulb.value }] }));
  const glow = useAnimatedStyle(() => ({ opacity: bulb.value * (1.4 - bulb.value) }));

  return (
    <View style={styles.sparkBox}>
      <Animated.View style={[styles.abs, sparkStyle]}>
        <Svg width={110} height={110} viewBox="0 0 24 24">
          <Path d="M12 2c.6 4.6 2.4 7.4 7 8-4.6.6-6.4 3.4-7 8-.6-4.6-2.4-7.4-7-8 4.6-.6 6.4-3.4 7-8z" fill="#C9B8FF" />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.abs, styles.bulbGlow, glow]} />
      <Animated.View style={[styles.abs, shieldStyle]}>
        <StrictShield size={130} solid>
          <Icon name="bulb" size={52} color={c.amber} strokeWidth={2} />
        </StrictShield>
      </Animated.View>
    </View>
  );
}

// ------------------------------------------------------------------ BS7 · the key flies to the friend who holds it

export function KeyToFriend({ play, name }: { play: boolean; name: string }) {
  const { c, t } = useTheme();
  const p = useSharedValue(play ? 0 : 1);
  const ring = useSharedValue(0);
  useEffect(() => {
    if (!play) return;
    p.value = withDelay(1400, withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.cubic) }));
    ring.value = withDelay(2450, withSequence(withTiming(1, { duration: 300 }), withTiming(0, { duration: 600 })));
  }, [play, p, ring]);

  const key = useAnimatedStyle(() => ({
    opacity: play ? (p.value <= 0 ? 0 : p.value >= 1 ? 0 : 1) : 0,
    transform: [{ translateX: 150 * p.value }, { translateY: -30 * Math.sin(Math.PI * p.value) }, { rotate: `${-35 * p.value}deg` }],
  }));
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.35 * ring.value }], opacity: 0.6 * ring.value }));

  return (
    <View style={styles.keyRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.keyIcon, key]}>
        <Icon name="key" size={26} color={c.amber} strokeWidth={2.2} />
      </Animated.View>
      <View style={styles.friend}>
        <View>
          <Animated.View style={[styles.halo, halo]} />
          <View style={styles.avatar}>
            <Text style={[t.heading, { fontSize: 20, color: '#06231A' }]}>{name.trim().charAt(0).toUpperCase() || '?'}</Text>
          </View>
        </View>
        <Text numberOfLines={1} style={[t.caption, { color: c.textSecondary, maxWidth: 80 }]}>
          {name}
        </Text>
      </View>
    </View>
  );
}

// ------------------------------------------------------------------ BS8 · the lock opens

export function UnlockShield({ play, size = 140 }: { play: boolean; size?: number }) {
  const p = useSharedValue(play ? 0 : 1);
  const glow = useSharedValue(0);
  useEffect(() => {
    if (!play) return;
    p.value = withDelay(350, withSpring(1, { damping: 9, stiffness: 140 }, (finished) => {
      if (finished) runOnJS(thud)(false);
    }));
    glow.value = withDelay(500, withSequence(withTiming(1, { duration: 400 }), withTiming(0.35, { duration: 1200 })));
  }, [play, p, glow]);

  const h = (size * 366) / 312;
  const k = size / 312;
  const shackle = useAnimatedStyle(() => ({ transform: [{ translateY: -14 * k * 2 * Math.min(1, p.value) }, { rotate: `${32 * p.value}deg` }] }));
  const halo = useAnimatedStyle(() => ({ opacity: glow.value }));

  return (
    <View style={{ width: size, height: h }}>
      <Animated.View style={[styles.unlockGlow, { width: size * 1.5, height: size * 1.5, borderRadius: size * 0.75, left: -size * 0.25, top: h / 2 - size * 0.75 }, halo]} />
      <StrictShield size={size} tone="mint">
        <View />
      </StrictShield>
      <Svg width={size} height={h} viewBox="-20 -20 312 366" style={StyleSheet.absoluteFill}>
        <Path d="M106 150h60v62h-60z" fill="none" stroke="#F1EDFF" strokeWidth={12} strokeLinejoin="round" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: [(156 + 20) * k, (150 + 20) * k, 0] }, shackle]}>
        <Svg width={size} height={h} viewBox="-20 -20 312 366">
          <Path d="M116 150v-18a20 20 0 0 1 40 0v18" fill="none" stroke="#F1EDFF" strokeWidth={12} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

// ------------------------------------------------------------------ BS5 · a "+1" that floats up and away

export function PlusOne({ play, delay }: { play: boolean; delay: number }) {
  const { c, t } = useTheme();
  const p = useSharedValue(0);
  useEffect(() => {
    if (play) p.value = withDelay(delay, withTiming(1, { duration: 1300, easing: Easing.out(Easing.quad) }));
  }, [play, delay, p]);
  const style = useAnimatedStyle(() => ({ opacity: p.value <= 0 ? 0 : p.value < 0.3 ? p.value / 0.3 : (1 - p.value) / 0.7, transform: [{ translateY: -34 * p.value }] }));
  if (!play) return null;
  return <Animated.Text style={[t.heading, { color: c.accent, marginLeft: 'auto' }, style]}>+1</Animated.Text>;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  abs: { position: 'absolute' },
  doorsIcon: { position: 'absolute' },
  half: { position: 'absolute', top: 0, overflow: 'hidden' },
  flash: { position: 'absolute', backgroundColor: 'rgba(199,125,255,0.45)' },
  reel: { width: 300, height: 220, overflow: 'hidden', borderRadius: 18 },
  strip: { gap: CARD_GAP, paddingTop: 8 },
  skel: {
    height: CARD_H,
    flexDirection: 'row',
    gap: 10,
    padding: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  skelThumb: { width: 48, borderRadius: 9 },
  skelLines: { flex: 1, gap: 7, paddingTop: 4 },
  skelLine: { height: 9, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.18)' },
  brakeLine: { position: 'absolute', left: 0, right: 0, top: 109, height: 2, backgroundColor: '#A78BFA' },
  brakeShield: { position: 'absolute', left: 124, top: 79 },
  dot: { position: 'absolute', width: 2, height: 2, borderRadius: 1, backgroundColor: '#FFFFFF' },
  moon: { position: 'absolute', left: 90, top: 40, width: 120, height: 120 },
  sparkBox: { width: 160, height: 170, alignItems: 'center', justifyContent: 'center' },
  bulbGlow: { width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(243,179,122,0.35)' },
  keyRow: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  keyIcon: { position: 'absolute', left: 60, top: 60 },
  friend: { position: 'absolute', left: 190, top: 24, alignItems: 'center', gap: 4 },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#34D399' },
  halo: { position: 'absolute', left: -6, top: -6, width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(243,179,122,0.6)' },
  unlockGlow: { position: 'absolute', backgroundColor: 'rgba(110,231,183,0.28)' },
});
