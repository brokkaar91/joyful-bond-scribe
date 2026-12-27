import React, { useEffect } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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
import Svg, { Path } from 'react-native-svg';

import { space, useTheme } from '@/theme';

import AppIcon from './AppIcon';
import Icon from './Icon';
import { thud } from './Motion';
import StrictShield, { type ShieldTone } from './StrictShield';

/**
 * The small moments around the shield (docs/DECISIONS.md, 2026-10-05). Each is
 * drawn in place, or on an IntroStage (src/components/Motion.tsx), and only
 * runs when `play` is true; otherwise it shows its last frame.
 */

// ------------------------------------------------------------------ SP4 · the shield closes over the app like doors

export const DOORS_CLOSE_MS = 1300;

export function DoorsShield({
  play,
  size,
  packageName,
  label,
  site = false,
  progress = 1,
  tone = 'violet',
  children,
}: {
  play: boolean;
  size: number;
  packageName: string;
  label: string;
  /** A website: a globe goes behind the doors instead of an app. */
  site?: boolean;
  /** 0–1: how far a wait has come, drawn along the outline. */
  progress?: number;
  tone?: ShieldTone;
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
            <AppIcon packageName={packageName} label={label} size={size * 0.42} site={site} />
          </Animated.View>
          <Animated.View style={[styles.half, { width: size / 2, height, left: 0 }, left]}>
            <StrictShield size={size} tone={tone} solid />
          </Animated.View>
          <Animated.View style={[styles.half, { width: size / 2, height, left: size / 2 }, right]}>
            <View style={{ marginLeft: -size / 2 }}>
              <StrictShield size={size} tone={tone} solid />
            </View>
          </Animated.View>
          <Animated.View pointerEvents="none" style={[styles.flash, { width: size * 1.4, height: size * 1.4, borderRadius: size * 0.7, left: -size * 0.2, top: height / 2 - size * 0.7 }, flash]} />
        </>
      ) : null}
      <Animated.View style={[StyleSheet.absoluteFill, play ? sealed : null]}>
        <StrictShield size={size} tone={tone} solid={play} progress={progress}>
          {children}
        </StrictShield>
      </Animated.View>
    </View>
  );
}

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

const FRIEND_W = 72;

/** Over the row the shield stands in (./PauseShield): from its middle to the friend on the right. */
export function KeyToFriend({ play, name }: { play: boolean; name: string }) {
  const { c, t } = useTheme();
  const { width } = useWindowDimensions();
  const far = (width - 2 * space.xl) / 2 - FRIEND_W / 2;
  const p = useSharedValue(play ? 0 : 1);
  const ring = useSharedValue(0);
  useEffect(() => {
    if (!play) return;
    p.value = withDelay(1600, withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.cubic) }));
    ring.value = withDelay(2550, withSequence(withTiming(1, { duration: 300 }), withTiming(0, { duration: 600 })));
  }, [play, p, ring]);

  const key = useAnimatedStyle(() => ({
    opacity: play ? (p.value <= 0 ? 0 : p.value >= 1 ? 0 : 1) : 0,
    transform: [{ translateX: far * p.value }, { translateY: -30 * Math.sin(Math.PI * p.value) }, { rotate: `${-35 * p.value}deg` }],
  }));
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.35 * ring.value }], opacity: 0.6 * ring.value }));

  return (
    <View pointerEvents="none" style={styles.keyRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={key}>
        <Icon name="key" size={26} color={c.amber} strokeWidth={2.2} />
      </Animated.View>
      <View style={styles.friend}>
        <View>
          <Animated.View style={[styles.halo, halo]} />
          <View style={styles.avatar}>
            <Text style={[t.heading, { fontSize: 20, lineHeight: 26, color: '#06231A' }]}>{name.trim().charAt(0).toUpperCase() || '?'}</Text>
          </View>
        </View>
        <Text numberOfLines={1} style={[t.caption, { color: c.textSecondary, maxWidth: FRIEND_W }]}>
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

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  doorsIcon: { position: 'absolute' },
  half: { position: 'absolute', top: 0, overflow: 'hidden' },
  flash: { position: 'absolute', backgroundColor: 'rgba(199,125,255,0.45)' },
  sparkBox: { width: 160, height: 170, alignItems: 'center', justifyContent: 'center' },
  bulbGlow: { width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(243,179,122,0.35)' },
  keyRow: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  friend: { position: 'absolute', right: 0, width: FRIEND_W, alignItems: 'center', gap: 4 },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#34D399' },
  halo: { position: 'absolute', left: -6, top: -6, width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(243,179,122,0.6)' },
  unlockGlow: { position: 'absolute', backgroundColor: 'rgba(110,231,183,0.28)' },
});
