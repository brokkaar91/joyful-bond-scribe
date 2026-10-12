import React, { useEffect, useState } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import { PAUSE_SCENES_ENABLED } from '@/config/features';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';

/**
 * The small parts the block screens' intros are made of (docs/DECISIONS.md,
 * 2026-10-05: SP4, BS1–BS8). An intro plays once, takes 2–3 seconds, and then
 * the screen is calm with everything on it. With "Remove animations" on, or
 * the build flag off, every part is simply in its final place (CLAUDE.md rule 7).
 */

/** Intros already shown, so coming back to the same block shows it settled. */
const played = new Set<string>();

/**
 * Whether this screen plays its intro. With a `key` it plays only the first
 * time that key is seen while the app runs (the same strict block after a
 * notification, say); without one it plays on every opening.
 */
export function useIntro(key?: string | null): boolean {
  const { reducedMotion } = useTheme();
  const [play] = useState(() => {
    if (!PAUSE_SCENES_ENABLED || reducedMotion) return false;
    if (key) {
      if (played.has(key)) return false;
      played.add(key);
    }
    return true;
  });
  return play;
}

/** Whether moving pictures are allowed at all right now. */
export function useMotionOn(): boolean {
  const { reducedMotion } = useTheme();
  return PAUSE_SCENES_ENABLED && !reducedMotion;
}

/** A soft thud at the moment something closes, if haptics are on. */
export function thud(strong = false) {
  if (!useSettings.getState().hapticsEnabled) return;
  void Haptics.impactAsync(strong ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
}

type RevealKind = 'up' | 'rise' | 'fade' | 'pop' | 'growX' | 'growY' | 'growXEnd';

/**
 * Fades its children in after `delay` ms: rising a little ('up'), stamped in
 * ('pop'), coming up from far below ('rise'), or growing from one side ('growX' from the left, 'growXEnd' from the
 * right, 'growY' from the bottom). Without `play` it renders them as they are.
 */
export function Reveal({
  play,
  delay = 0,
  duration = 500,
  kind = 'up',
  style,
  children,
}: {
  play: boolean;
  delay?: number;
  duration?: number;
  kind?: RevealKind;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}) {
  const motion = useMotionOn();
  const on = play && motion;
  const p = useSharedValue(on ? 0 : 1);

  useEffect(() => {
    if (!on) {
      p.value = 1;
      return;
    }
    p.value =
      kind === 'pop'
        ? withDelay(delay, withSpring(1, { damping: 11, stiffness: 180 }))
        : withDelay(delay, withTiming(1, { duration, easing: Easing.out(Easing.cubic) }));
    // Once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  const animated = useAnimatedStyle(() => {
    const v = p.value;
    switch (kind) {
      case 'fade':
        return { opacity: v };
      case 'rise':
        return { opacity: v, transform: [{ translateY: 160 * (1 - v) }] };
      case 'pop':
        return { opacity: Math.min(1, v * 2), transform: [{ scale: 1.8 - 0.8 * v }] };
      case 'growX':
      case 'growXEnd':
        return { transform: [{ scaleX: v }] };
      case 'growY':
        return { transform: [{ scaleY: v }] };
      default:
        return { opacity: v, transform: [{ translateY: 14 * (1 - v) }] };
    }
  });

  const origin: ViewStyle | null =
    kind === 'growX' ? { transformOrigin: 'left' } : kind === 'growXEnd' ? { transformOrigin: 'right' } : kind === 'growY' ? { transformOrigin: 'bottom' } : null;
  return <Animated.View style={[style, origin, animated]}>{children}</Animated.View>;
}

/** A number that counts up to `to` once, after `delay` ms; `to` straight away without `play`. */
export function useCountUp(to: number, play: boolean, delay = 0, duration = 1200): number {
  const motion = useMotionOn();
  const on = play && motion;
  const [value, setValue] = useState(on ? 0 : to);

  useEffect(() => {
    if (!on) {
      setValue(to);
      return;
    }
    let frame = 0;
    let start = 0;
    const timer = setTimeout(() => {
      const step = (now: number) => {
        if (!start) start = now;
        const k = Math.min(1, (now - start) / duration);
        // Fast first, slow at the end, like a counter settling.
        setValue(Math.round(to * (1 - Math.pow(1 - k, 3))));
        if (k < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [on, to, delay, duration]);

  return value;
}

/**
 * The first seconds of a block screen: a dark stage over everything with the
 * moment on it, which fades away after `hold` ms and is then gone. It takes
 * touches while it shows, so no button is pressed unseen; Back still works.
 */
export function IntroStage({ play, hold = 2600, children }: { play: boolean; hold?: number; children: React.ReactNode }) {
  const { c } = useTheme();
  const motion = useMotionOn();
  const [gone, setGone] = useState(!(play && motion));
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (gone) return;
    opacity.value = withDelay(hold, withTiming(0, { duration: 450, easing: Easing.in(Easing.quad) }));
    const timer = setTimeout(() => setGone(true), hold + 500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  if (gone) return null;
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.stage, { backgroundColor: c.bg }, style]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: { zIndex: 10, alignItems: 'center', justifyContent: 'center' },
});
