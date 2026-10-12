import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { PAUSE_SCENES_ENABLED } from '@/config/features';
import { formatDuration } from '@/lib/format';
import type { PauseScene } from '@/lib/pauseScene';
import { useTheme } from '@/theme';
import { tr } from '@/i18n';

import AppIcon from './AppIcon';
import { DOORS_CLOSE_MS, DoorsShield } from './BlockIntros';
import BreathingShield from './BreathingShield';
import { useMotionOn } from './Motion';

/**
 * The pictures of the pause (docs/DECISIONS.md, 2026-10-05: SP1, SP2, SP3, SP5
 * and BS1; 2026-10-12: SP4's doors on the ordinary pause). Every one holds
 * exactly one countdown that says when to breathe and calls `onDone`, so the
 * pause itself works the same whatever the picture. With "Remove animations" on, each shows its
 * last frame and only the number counts down (CLAUDE.md rule 7).
 */

const HALF_BREATH = 4000;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type SceneProps = {
  scene: PauseScene;
  seconds: number;
  onDone: () => void;
  packageName: string;
  appLabel: string;
  site: boolean;
  /** Minutes in this app today, for the sand. */
  minutesToday: number;
};

export function PauseSceneView(props: SceneProps) {
  if (!PAUSE_SCENES_ENABLED) return <BreathingShield seconds={props.seconds} size={140} onDone={props.onDone} />;
  switch (props.scene) {
    case 'doors':
      return <DoorsScene {...props} />;
    case 'water':
      return <WaterScene {...props} />;
    case 'sand':
      return <SandScene {...props} />;
    case 'focus':
      return <FocusScene {...props} />;
    default:
      return <BreathingShield seconds={props.seconds} size={140} onDone={props.onDone} />;
  }
}

/** What sits behind the whole screen: the breathing aurora (SP1). */
export function PauseBackdrop({ scene }: { scene: PauseScene }) {
  if (!PAUSE_SCENES_ENABLED) return null;
  if (scene === 'aurora') return <Aurora />;
  return null;
}

/** 0 → 1 → 0 with the breath, 4 s in and 4 s out; still at 0.5 without motion. */
function useBreath(): SharedValue<number> {
  const motion = useMotionOn();
  const v = useSharedValue(motion ? 0 : 0.5);
  useEffect(() => {
    if (!motion) return;
    v.value = withRepeat(
      withSequence(
        withTiming(1, { duration: HALF_BREATH, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: HALF_BREATH, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
    );
  }, [motion, v]);
  return v;
}

// ------------------------------------------------------------------ SP4 · the shield closes over the app, then breathes

const DOORS_SIZE = 168;
const HALF_BREATH_S = HALF_BREATH / 1000;

/**
 * The doors of the strict block (SP4) on an ordinary pause (Geoff,
 * 2026-10-12): the two halves of the shield slide over the app and close with
 * a soft thud; then the closed shield swells with the breath while the seconds
 * count down inside it.
 */
function DoorsScene({ seconds, onDone, packageName, appLabel }: SceneProps) {
  const { c, t } = useTheme();
  const motion = useMotionOn();
  const breath = useBreath();
  const [left, setLeft] = useState(seconds);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const started = Date.now();
    const tick = setInterval(() => {
      const remaining = Math.max(0, seconds - Math.floor((Date.now() - started) / 1000));
      setLeft(remaining);
      if (remaining === 0) {
        clearInterval(tick);
        done.current?.();
      }
    }, 250);
    return () => clearInterval(tick);
  }, [seconds]);

  // The shield only starts to breathe once the doors are shut.
  const settled = useSharedValue(motion ? 0 : 1);
  useEffect(() => {
    if (motion) settled.value = withDelay(DOORS_CLOSE_MS, withTiming(1, { duration: 600 }));
  }, [motion, settled]);
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.06 * breath.value * settled.value }] }));
  const glow = useAnimatedStyle(() => ({
    opacity: settled.value * (0.25 + 0.55 * breath.value),
    transform: [{ scale: 0.8 + 0.35 * breath.value }],
  }));

  const elapsed = seconds - left;
  const breathingIn = Math.floor(elapsed / HALF_BREATH_S) % 2 === 0;
  const height = (DOORS_SIZE * 366) / 312;

  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={tr('{seconds} seconds left. Breathe with the shield.', { seconds: left })}
      style={styles.center}
    >
      <View style={{ width: DOORS_SIZE * 1.5, height: height * 1.1, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View pointerEvents="none" style={[styles.doorsGlow, glow]}>
          <Svg width={260} height={260}>
            <Defs>
              <RadialGradient id="doors-glow" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#9A5CF6" stopOpacity={0.55} />
                <Stop offset="0.6" stopColor="#6F6BFF" stopOpacity={0.15} />
                <Stop offset="1" stopColor="#6F6BFF" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={130} cy={130} r={130} fill="url(#doors-glow)" />
          </Svg>
        </Animated.View>
        <Animated.View style={swell}>
          <DoorsShield play={motion} size={DOORS_SIZE} packageName={packageName} label={appLabel}>
            <Text style={[t.display, { fontSize: 50, lineHeight: 58, color: '#F1EDFF' }]}>{String(left)}</Text>
          </DoorsShield>
        </Animated.View>
      </View>
      <Text style={[t.heading, { fontSize: 20, color: c.textPrimary }]}>
        {left === 0 ? tr('Well done.') : breathingIn ? tr('Breathe in…') : tr('Breathe out…')}
      </Text>
    </View>
  );
}

// ------------------------------------------------------------------ SP1 · the aurora breathes along

const BLOBS = [
  { color: '#34D399', size: 420, left: -150, top: '12%', phase: 1 },
  { color: '#8B5CF6', size: 380, right: -150, top: '28%', phase: -1 },
  { color: '#38BDF8', size: 440, left: -40, bottom: -160, phase: 1 },
] as const;

function Aurora() {
  const { isNight } = useTheme();
  const breath = useBreath();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {BLOBS.map((b, i) => (
        <Blob key={i} breath={breath} blob={b} dim={isNight ? 0.45 : 0.85} />
      ))}
    </View>
  );
}

function Blob({ breath, blob, dim }: { breath: SharedValue<number>; blob: (typeof BLOBS)[number]; dim: number }) {
  const style = useAnimatedStyle(() => {
    const k = blob.phase > 0 ? breath.value : 1 - breath.value;
    return { transform: [{ scale: 0.82 + 0.3 * k }], opacity: dim * (0.55 + 0.45 * k) };
  });
  const id = `blob-${blob.color.slice(1)}`;
  const { color, size, phase: _phase, ...place } = blob;
  return (
    <Animated.View style={[{ position: 'absolute', width: size, height: size }, place, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.55} />
            <Stop offset="0.6" stopColor={color} stopOpacity={0.18} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

// ------------------------------------------------------------------ SP2 · the app sinks into dark water

const WATER_W = 280;
const WATER_H = 200;
const SURFACE = 96;

function WaterScene({ seconds, onDone, packageName, appLabel, site }: SceneProps) {
  const { c, t } = useTheme();
  const motion = useMotionOn();
  const sink = useSharedValue(motion ? 0 : 1);

  useEffect(() => {
    if (motion) sink.value = withTiming(1, { duration: seconds * 1000, easing: Easing.inOut(Easing.quad) });
  }, [motion, seconds, sink]);

  const icon = useAnimatedStyle(() => ({
    transform: [{ translateY: 12 + 62 * sink.value }, { scale: 1 - 0.22 * sink.value }],
    opacity: 1 - 0.55 * sink.value,
  }));

  return (
    <View style={styles.center}>
      <View style={{ width: WATER_W, height: WATER_H }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Animated.View style={[styles.waterIcon, icon]}>
          <AppIcon packageName={packageName} label={appLabel} size={72} site={site} />
        </Animated.View>
        <Svg width={WATER_W} height={WATER_H} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="water" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#0E3B46" stopOpacity={0.55} />
              <Stop offset="1" stopColor="#05131A" stopOpacity={0.95} />
            </LinearGradient>
            <LinearGradient id="surface" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#6EE7B7" stopOpacity={0} />
              <Stop offset="0.5" stopColor="#6EE7B7" stopOpacity={0.55} />
              <Stop offset="1" stopColor="#6EE7B7" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={SURFACE} width={WATER_W} height={WATER_H - SURFACE} rx={24} fill="url(#water)" />
          <Rect x={0} y={SURFACE - 1} width={WATER_W} height={2} fill="url(#surface)" />
        </Svg>
        {motion ? [0, 1, 2].map((i) => <Ripple key={i} delay={i * 1333} />) : null}
      </View>
      <BreathingShield seconds={seconds} size={64} onDone={onDone} />
      <Text style={[t.caption, { color: c.textSecondary, textAlign: 'center' }]}>{tr('Let it sink. The urge does too.')}</Text>
    </View>
  );
}

function Ripple({ delay }: { delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withRepeat(withTiming(1, { duration: 4000, easing: Easing.out(Easing.quad) }), -1));
  }, [delay, p]);
  const style = useAnimatedStyle(() => ({ opacity: 0.7 * (1 - p.value), transform: [{ scale: 0.25 + 1.6 * p.value }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.ripple, style]}>
      <Svg width={160} height={36}>
        <Ellipse cx={80} cy={18} rx={78} ry={16} fill="none" stroke="#6EE7B7" strokeWidth={1.5} />
      </Svg>
    </Animated.View>
  );
}

// ------------------------------------------------------------------ SP3 · your time falls like sand

const GRAINS = 18;

function SandScene({ seconds, onDone, appLabel, minutesToday }: SceneProps) {
  const { c, t } = useTheme();
  const motion = useMotionOn();
  const pile = useSharedValue(motion ? 0.35 : 1);

  useEffect(() => {
    if (motion) pile.value = withTiming(1, { duration: seconds * 1000, easing: Easing.out(Easing.quad) });
  }, [motion, seconds, pile]);

  const pileStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: pile.value }] }));
  const grains = useMemo(() => Array.from({ length: GRAINS }, (_, i) => ({ x: ((i * 37) % 70) - 35, delay: (i * 173) % 1400 })), []);

  return (
    <View style={styles.center}>
      <Text style={[t.label, { color: c.amber }]}>{tr('{app} today', { app: appLabel }).toUpperCase()}</Text>
      <Text style={[t.display, { fontSize: 40, lineHeight: 46, color: c.textPrimary }]}>{formatDuration(minutesToday)}</Text>
      <View style={styles.sand} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <View style={styles.neck} />
        {motion ? grains.map((g, i) => <Grain key={i} x={g.x} delay={g.delay} />) : null}
        <Animated.View style={[styles.pile, { backgroundColor: c.amber }, pileStyle]} />
      </View>
      <BreathingShield seconds={seconds} size={64} onDone={onDone} />
      <Text style={[t.caption, { color: c.textSecondary, textAlign: 'center' }]}>{tr('Every grain is a minute.')}</Text>
    </View>
  );
}

function Grain({ x, delay }: { x: number; delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withRepeat(withTiming(1, { duration: 1400, easing: Easing.in(Easing.quad) }), -1));
  }, [delay, p]);
  const style = useAnimatedStyle(() => ({
    opacity: p.value < 0.9 ? 0.9 : (1 - p.value) * 9,
    transform: [{ translateX: x * 0.4 * p.value }, { translateY: 96 * p.value }],
  }));
  return <Animated.View style={[styles.grain, style]} />;
}

// ------------------------------------------------------------------ BS1 · a Focus or block: the app is drawn into the shield

const RING = 196;
const RING_R = 92;
const RING_LEN = 2 * Math.PI * RING_R;

function FocusScene({ seconds, onDone, packageName, appLabel, site }: SceneProps) {
  const motion = useMotionOn();
  const swallow = useSharedValue(motion ? 0 : 1);
  const ring = useSharedValue(motion ? 0 : 1);

  useEffect(() => {
    if (!motion) return;
    swallow.value = withDelay(500, withTiming(1, { duration: 1100, easing: Easing.in(Easing.cubic) }));
    ring.value = withDelay(1500, withTiming(1, { duration: 1600, easing: Easing.out(Easing.cubic) }));
  }, [motion, swallow, ring]);

  const icon = useAnimatedStyle(() => ({
    opacity: 1 - swallow.value,
    transform: [{ translateY: -12 + 20 * swallow.value }, { scale: 1 - 0.85 * swallow.value }, { rotate: `${-30 * swallow.value}deg` }],
  }));
  const flash = useAnimatedStyle(() => {
    const k = swallow.value >= 1 ? Math.max(0, 1 - (ring.value - 0) * 2.2) : 0;
    return { opacity: k * 0.9, transform: [{ scale: 0.6 + 0.9 * ring.value }] };
  });
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: RING_LEN * (1 - ring.value) }));

  return (
    <View style={styles.center}>
      <View style={{ width: RING, height: RING, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="focus-ring" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#34D399" />
              <Stop offset="1" stopColor="#38BDF8" />
            </LinearGradient>
          </Defs>
          <Circle cx={RING / 2} cy={RING / 2} r={RING_R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={5} />
          <AnimatedCircle
            cx={RING / 2}
            cy={RING / 2}
            r={RING_R}
            fill="none"
            stroke="url(#focus-ring)"
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={`${RING_LEN} ${RING_LEN}`}
            animatedProps={ringProps}
            transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
          />
        </Svg>
        <Animated.View pointerEvents="none" style={[styles.flash, flash]} />
        <BreathingShield seconds={seconds} size={120} onDone={onDone} showLabel={false} />
        {motion ? (
          <Animated.View pointerEvents="none" style={[styles.swallow, icon]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <AppIcon packageName={packageName} label={appLabel} size={68} site={site} />
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: 10 },
  waterIcon: { position: 'absolute', left: WATER_W / 2 - 36, top: 0 },
  ripple: { position: 'absolute', left: WATER_W / 2 - 80, top: SURFACE - 18 },
  sand: { width: 220, height: 130, alignItems: 'center' },
  neck: { width: 120, height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.25)' },
  grain: { position: 'absolute', top: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: '#F3B37A' },
  pile: {
    position: 'absolute',
    bottom: 0,
    width: 200,
    height: 46,
    borderTopLeftRadius: 100,
    borderTopRightRadius: 100,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    opacity: 0.85,
    transformOrigin: 'bottom',
  },
  star: { position: 'absolute', width: 2, height: 2, borderRadius: 1, backgroundColor: '#FFFFFF' },
  words: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 9 },
  word: { fontSize: 30, lineHeight: 38 },
  doorsGlow: { position: 'absolute', width: 260, height: 260 },
  flash: { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(110,231,183,0.35)' },
  swallow: { position: 'absolute' },
});
