import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { tr, trCount } from '@/i18n';
import { formatDecimal } from '@/lib/format';
import { FREE_LIMITS } from '@/lib/premium';
import { TRIAL_REMINDER_MS } from '@/lib/trial';
import { FEATURES } from '@/config/features';
import { useTheme } from '@/theme';

import AppIcon from './AppIcon';
import BreathingShield, { OUTLINE, SHIELD } from './BreathingShield';
import { DoorsShield } from './BlockIntros';
import Icon from './Icon';
import { Reveal, thud, useCountUp, useMotionOn } from './Motion';
import StrictShield from './StrictShield';

/**
 * The moving pictures of the onboarding (docs/DECISIONS.md, 2026-10-06; canvas
 * "Nieuwe onboarding: het hele verhaal"). Each plays once when its screen
 * opens; with "Remove animations" on it shows its last frame.
 */

const AMBER = '#F3B37A';
const MINT = '#6EE7B7';
const AnimatedPath = Animated.createAnimatedComponent(Path);

// ------------------------------------------------------------------ NO1 · your apps pulled in, the shield pushes them back

export function AppOrbit({ apps }: { apps: { pkg: string; label: string }[] }) {
  const motion = useMotionOn();
  const p = useSharedValue(motion ? 0 : 1);
  useEffect(() => {
    if (!motion) return;
    p.value = withSequence(
      withTiming(0.55, { duration: 1500, easing: Easing.in(Easing.quad) }),
      withTiming(1, { duration: 900, easing: Easing.out(Easing.back(1.6)) }),
    );
  }, [motion, p]);
  const shield = useAnimatedStyle(() => {
    const k = Math.max(0, (p.value - 0.5) / 0.5);
    return { opacity: k, transform: [{ scale: 0.4 + 0.6 * k }] };
  });
  const ring = useAnimatedStyle(() => {
    const k = Math.max(0, (p.value - 0.55) / 0.45);
    return { opacity: k < 1 ? 0.8 * (1 - k) : 0, transform: [{ scale: 0.5 + 0.7 * k }] };
  });
  const shown = apps.slice(0, 6);
  return (
    <View style={styles.orbit} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {shown.map((a, i) => (
        <OrbitIcon key={a.pkg} p={p} angle={(i / shown.length) * Math.PI * 2 - Math.PI / 2} pkg={a.pkg} label={a.label} />
      ))}
      <Animated.View style={[styles.orbitRing, ring]} />
      <Animated.View style={shield}>
        <BreathShield size={104} />
      </Animated.View>
    </View>
  );
}

function OrbitIcon({ p, angle, pkg, label }: { p: SharedValue<number>; angle: number; pkg: string; label: string }) {
  const style = useAnimatedStyle(() => {
    // 0 → far out, 0.55 → pulled close to the middle, 1 → back on its orbit.
    const r = p.value <= 0.55 ? 150 - (p.value / 0.55) * 105 : 45 + ((p.value - 0.55) / 0.45) * 75;
    return { transform: [{ translateX: Math.cos(angle) * r }, { translateY: Math.sin(angle) * r }, { scale: p.value <= 0.55 ? 1 - p.value * 0.3 : 0.9 }] };
  });
  return (
    <Animated.View style={[styles.orbitIcon, style]}>
      <AppIcon packageName={pkg} label={label} size={44} />
    </Animated.View>
  );
}

/** The shield, gently breathing (4 s in, 4 s out). */
export function BreathShield({ size, children }: { size: number; children?: React.ReactNode }) {
  const motion = useMotionOn();
  const v = useSharedValue(0);
  useEffect(() => {
    if (!motion) return;
    v.value = withRepeat(withSequence(withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 4000, easing: Easing.inOut(Easing.sin) })), -1);
  }, [motion, v]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 0.94 + 0.08 * v.value }] }));
  return (
    <Animated.View style={style}>
      <StrictShield size={size} solid>
        {children ?? <Icon name="lock" size={size * 0.3} color="#F1EDFF" strokeWidth={2.4} />}
      </StrictShield>
    </Animated.View>
  );
}

// ------------------------------------------------------------------ NO2 · a week, hidden until you allow it

const BAR_HEIGHTS = [0.62, 0.8, 0.55, 0.9, 0.7, 1, 0.76];

export function HiddenWeek() {
  const { c, t } = useTheme();
  return (
    <View style={[styles.hiddenWeek, { borderColor: c.glassBorder, backgroundColor: c.glass }]} accessibilityLabel={tr('Your week, hidden until you allow usage access')}>
      <View style={styles.bars}>
        {BAR_HEIGHTS.map((h, i) => (
          <GrowBar key={i} height={h} delay={300 + i * 90} />
        ))}
      </View>
      <View style={[styles.lockPill, { backgroundColor: 'rgba(7,10,18,0.85)' }]}>
        <Icon name="lock" size={16} color={c.accent} />
        <Text style={[t.caption, { color: c.textPrimary }]}>{tr('Hidden until you allow it')}</Text>
      </View>
    </View>
  );
}

function GrowBar({ height, delay }: { height: number; delay: number }) {
  const motion = useMotionOn();
  const p = useSharedValue(motion ? 0.15 : 1);
  useEffect(() => {
    if (motion) p.value = withDelay(delay, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [motion, delay, p]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: p.value }] }));
  return (
    <View style={styles.barSlot}>
      <Animated.View style={[styles.bar, { height: `${height * 100}%`, transformOrigin: 'bottom' }, style]} />
    </View>
  );
}

/**
 * NO2b / NO12c: what Android's own page will look like, with ScreenLimit's
 * switch going on, so people know what to look for before they leave.
 */
export function SettingsHint({ page, text }: { page: string; text: string }) {
  const { c, t } = useTheme();
  const motion = useMotionOn();
  const on = useSharedValue(motion ? 0 : 1);
  useEffect(() => {
    if (!motion) return;
    on.value = withRepeat(withSequence(withDelay(900, withTiming(1, { duration: 250 })), withDelay(2600, withTiming(0, { duration: 1 }))), -1);
  }, [motion, on]);
  const track = useAnimatedStyle(() => ({ backgroundColor: on.value > 0.5 ? '#8AB4F8' : '#5F6368' }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: 18 * on.value }] }));
  return (
    <View style={[styles.hint, { borderColor: c.glassBorder }]}>
      <View style={styles.hintPhone} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={[t.caption, { color: '#E8EAED', fontSize: 13 }]}>{page}</Text>
        {['', 'ScreenLimit', ''].map((name, i) => (
          <View key={i} style={[styles.hintRow, name ? { backgroundColor: 'rgba(138,180,248,0.12)' } : null]}>
            <View style={[styles.hintIcon, { backgroundColor: name ? '#8B5CF6' : '#3C4043' }]} />
            <View style={{ flex: 1 }}>
              {name ? <Text style={[t.caption, { color: '#E8EAED', fontSize: 13 }]}>{name}</Text> : <View style={styles.hintLine} />}
            </View>
            {name ? (
              <Animated.View style={[styles.toggle, track]}>
                <Animated.View style={[styles.toggleKnob, knob]} />
              </Animated.View>
            ) : (
              <View style={[styles.toggle, { backgroundColor: '#5F6368' }]}>
                <View style={styles.toggleKnob} />
              </View>
            )}
          </View>
        ))}
      </View>
      <Text style={[t.caption, { flex: 1, fontSize: 13, lineHeight: 18, color: c.textSecondary }]}>{text}</Text>
    </View>
  );
}

// ------------------------------------------------------------------ NO4 / NO8 · your life in years

/**
 * One square per year until 80. `amber` of them (the last ones) are the
 * phone's; `mint` of those turn back to you, from the end (bottom right) so
 * they read as one block. Fractions show as part of a square.
 */
export function YearsGrid({ total, amber, mint = 0, delay = 400 }: { total: number; amber: number; mint?: number; delay?: number }) {
  const count = Math.max(1, Math.round(total));
  const firstPhone = count - Math.min(count, Math.ceil(amber));
  // Real pixel sizes, measured once the grid is laid out: eight squares to a
  // row on every phone, never a percentage that Android rounds into seven.
  const [width, setWidth] = useState(0);
  const size = width > 0 ? Math.floor((width - (GRID_COLUMNS - 1) * GRID_GAP) / GRID_COLUMNS) : 0;
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.grid, size === 0 ? { minHeight: 300 } : null]}
      accessible
      accessibilityLabel={tr('{years} of your {total} years until 80 on your phone, at this pace.', { years: formatDecimal(amber), total: count })}
    >
      {size > 0
        ? Array.from({ length: count }, (_, i) => {
            const k = i - firstPhone;
            const phone = k >= 0;
            const amberShare = phone ? Math.max(0, Math.min(1, amber - (count - 1 - i))) : 0;
            const fromEnd = count - 1 - i;
            const mintShare = phone ? Math.max(0, Math.min(1, mint - fromEnd)) : 0;
            return <YearCell key={i} size={size} index={phone ? k : -1} turnIndex={fromEnd} amberShare={amberShare} mintShare={mintShare} delay={delay} />;
          })
        : null}
    </View>
  );
}

const GRID_COLUMNS = 8;
const GRID_GAP = 6;

/**
 * One year. Only opacity and scale move (the properties Android animates on
 * its own thread); the amber and mint parts have fixed widths in pixels.
 */
function YearCell({
  size,
  index,
  turnIndex,
  amberShare,
  mintShare,
  delay,
}: {
  size: number;
  index: number;
  /** Position counted from the last square: the order the years turn back. */
  turnIndex: number;
  amberShare: number;
  mintShare: number;
  delay: number;
}) {
  const motion = useMotionOn();
  const fill = useSharedValue(motion && index >= 0 ? 0 : 1);
  const turn = useSharedValue(motion ? 0 : 1);
  const minted = mintShare > 0;

  useEffect(() => {
    if (index < 0 || !motion) return;
    fill.value = withDelay(delay + index * 110, withTiming(1, { duration: 260 }));
  }, [index, motion, delay, fill]);

  useEffect(() => {
    if (!minted) {
      turn.value = 0;
      return;
    }
    turn.value = motion ? withDelay(turnIndex * 220, withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic) })) : 1;
  }, [minted, turnIndex, motion, turn]);

  const amberStyle = useAnimatedStyle(() => ({ opacity: fill.value, transform: [{ scale: 0.6 + 0.4 * fill.value }] }));
  const mintStyle = useAnimatedStyle(() => ({ opacity: turn.value, transform: [{ scaleX: turn.value }] }));

  return (
    <View style={[styles.cell, { width: size, height: size }]}>
      {amberShare > 0 ? <Animated.View style={[styles.cellAmber, { width: Math.round(amberShare * size) }, amberStyle]} /> : null}
      {minted ? <Animated.View style={[styles.cellMint, { width: Math.round(mintShare * size), transformOrigin: 'right' }, mintStyle]} /> : null}
    </View>
  );
}

// ------------------------------------------------------------------ NO6 · three moves, as a short story

const SLIDE_MS = 4000;

export function ThreeMoves({ topPkg, topLabel }: { topPkg: string; topLabel: string }) {
  const { c, t } = useTheme();
  const motion = useMotionOn();
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    if (!motion || slide >= 2) return;
    const timer = setTimeout(() => setSlide((s) => Math.min(2, s + 1)), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [slide, motion]);

  const slides = [
    { title: tr('A pause'), text: tr('Before the apps that pull you in. You breathe, then you choose.') },
    { title: tr('A block'), text: tr('At night or while you work, {app} simply stays closed. Calls and messages still come through.', { app: topLabel }) },
    { title: tr('Time back'), text: tr('Every day you see what came back. Measured on this phone, never guessed.') },
  ];
  const s = slides[slide]!;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${s.title}. ${s.text}`}
      accessibilityHint={tr('Tap for the next one')}
      onPress={() => setSlide((x) => (x + 1) % 3)}
      style={styles.moves}
    >
      <View style={styles.storyBars}>
        {slides.map((_, i) => (
          <StoryBar key={`${i}-${slide}`} state={i < slide ? 'done' : i === slide ? 'now' : 'next'} motion={motion} />
        ))}
      </View>
      <View style={styles.moveArt} key={slide}>
        {slide === 0 ? <BreathingShield seconds={8} size={120} showLabel={false} /> : null}
        {slide === 1 ? (
          <DoorsShield play={motion} size={130} packageName={topPkg} label={topLabel}>
            <Icon name="lock" size={40} color="#F1EDFF" strokeWidth={2.4} />
          </DoorsShield>
        ) : null}
        {slide === 2 ? <WeekGrowing /> : null}
      </View>
      <Text style={[t.display, { fontSize: 28, lineHeight: 32, color: c.textPrimary, textAlign: 'center' }]}>{s.title}</Text>
      <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary, textAlign: 'center' }]}>{s.text}</Text>
    </Pressable>
  );
}

function StoryBar({ state, motion }: { state: 'done' | 'now' | 'next'; motion: boolean }) {
  const p = useSharedValue(state === 'done' || (state === 'now' && !motion) ? 1 : 0);
  useEffect(() => {
    if (state === 'now' && motion) p.value = withTiming(1, { duration: SLIDE_MS, easing: Easing.linear });
  }, [state, motion, p]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: p.value }] }));
  return (
    <View style={styles.storyTrack}>
      <Animated.View style={[styles.storyFill, { transformOrigin: 'left' }, style]} />
    </View>
  );
}

function WeekGrowing() {
  const { c } = useTheme();
  return (
    <View style={[styles.bars, { width: 200, height: 120 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[0.3, 0.45, 0.4, 0.6, 0.7, 0.85, 1].map((h, i) => (
        <View key={i} style={styles.barSlot}>
          <GrowBarColor height={h} delay={i * 120} color={i === 6 ? c.accent : 'rgba(52,211,153,0.4)'} />
        </View>
      ))}
    </View>
  );
}

function GrowBarColor({ height, delay, color }: { height: number; delay: number; color: string }) {
  const motion = useMotionOn();
  const p = useSharedValue(motion ? 0 : 1);
  useEffect(() => {
    if (motion) p.value = withDelay(delay, withSpring(1, { damping: 12 }));
  }, [motion, delay, p]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: p.value }] }));
  return <Animated.View style={[styles.bar, { height: `${height * 100}%`, backgroundColor: color, transformOrigin: 'bottom' }, style]} />;
}

// ------------------------------------------------------------------ NO10 · sign by holding the shield

export function ShieldHold({ seconds = 3, size = 150, onSigned }: { seconds?: number; size?: number; onSigned: () => void }) {
  const { c, t } = useTheme();
  const motion = useMotionOn();
  const p = useSharedValue(0);
  const flash = useSharedValue(0);
  const [signed, setSigned] = useState(false);

  const done = () => {
    setSigned(true);
    thud(true);
    onSigned();
  };

  function start() {
    if (signed) return;
    p.value = withTiming(1, { duration: seconds * 1000, easing: Easing.linear }, (finished) => {
      if (!finished) return;
      flash.value = withSequence(withTiming(1, { duration: 150 }), withTiming(0, { duration: 900 }));
      runOnJS(done)();
    });
  }
  function stop() {
    if (signed || p.value >= 1) return;
    p.value = withTiming(0, { duration: 300 });
  }

  const h = (size * 366) / 312;
  const rim = useAnimatedProps(() => ({ strokeDashoffset: OUTLINE * (1 - p.value) }));
  const glow = useAnimatedStyle(() => ({ opacity: flash.value, transform: [{ scale: 0.7 + 0.6 * (1 - flash.value) }] }));

  return (
    <View style={styles.holdWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('Hold the shield for {seconds} seconds to sign', { seconds })}
        accessibilityState={{ checked: signed }}
        onPressIn={start}
        onPressOut={stop}
        onLongPress={() => undefined}
        delayLongPress={seconds * 1000 + 500}
        style={{ width: size, height: h }}
      >
        {motion ? <Animated.View pointerEvents="none" style={[styles.holdGlow, { width: size * 1.6, height: size * 1.6, borderRadius: size * 0.8, left: -size * 0.3, top: h / 2 - size * 0.8 }, glow]} /> : null}
        <Svg width={size} height={h} viewBox="-20 -20 312 366">
          <Defs>
            <LinearGradient id="hold-grad" x1="20" y1="20" x2="252" y2="306" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#34D399" />
              <Stop offset="1" stopColor="#38BDF8" />
            </LinearGradient>
          </Defs>
          <Path d={SHIELD} fill="#1A1440" stroke="rgba(255,255,255,0.12)" strokeWidth={30} strokeLinejoin="round" />
          <AnimatedPath
            d={SHIELD}
            fill="none"
            stroke="url(#hold-grad)"
            strokeWidth={30}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={`${OUTLINE} ${OUTLINE}`}
            animatedProps={rim}
          />
        </Svg>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.holdInside]}>
          <Icon name={signed ? 'check' : 'pen'} size={signed ? 54 : 36} color={signed ? MINT : '#F1EDFF'} strokeWidth={2.6} />
        </View>
      </Pressable>
      <Text accessibilityLiveRegion="polite" style={[signed ? t.heading : t.body, { textAlign: 'center', color: signed ? c.accent : c.textSecondary }]}>
        {signed ? tr('Signed.') : tr('Hold the shield for {seconds} seconds to sign', { seconds })}
      </Text>
    </View>
  );
}

// ------------------------------------------------------------------ NO12 · the shield fills a third per permission

export function ShieldSegments({ done, size = 120 }: { done: boolean[]; size?: number }) {
  const all = done.every(Boolean);
  const h = (size * 366) / 312;
  const third = OUTLINE / done.length;
  return (
    <View style={{ width: size, height: h, alignSelf: 'center' }} accessible accessibilityLabel={tr('{n} of {total} switched on', { n: done.filter(Boolean).length, total: done.length })}>
      <Svg width={size} height={h} viewBox="-20 -20 312 366">
        <Defs>
          <LinearGradient id="seg-grad" x1="20" y1="20" x2="252" y2="306" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#34D399" />
            <Stop offset="1" stopColor="#38BDF8" />
          </LinearGradient>
        </Defs>
        <Path d={SHIELD} fill="#1A1440" stroke="rgba(255,255,255,0.10)" strokeWidth={30} strokeLinejoin="round" />
        {done.map((on, i) => (
          <Segment key={i} on={on} from={i * third} length={third} />
        ))}
      </Svg>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.holdInside]}>
        <Icon name="lock" size={size * 0.32} color={all ? '#F1EDFF' : 'rgba(241,237,255,0.35)'} strokeWidth={2.4} />
      </View>
    </View>
  );
}

function Segment({ on, from, length }: { on: boolean; from: number; length: number }) {
  const motion = useMotionOn();
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = motion ? withTiming(on ? 1 : 0, { duration: 600, easing: Easing.out(Easing.cubic) }) : on ? 1 : 0;
    if (on && motion) thud(false);
  }, [on, motion, p]);
  const props = useAnimatedProps(() => ({ strokeDasharray: `${length * p.value} ${OUTLINE}` }));
  return (
    <AnimatedPath
      d={SHIELD}
      fill="none"
      stroke="url(#seg-grad)"
      strokeWidth={30}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDashoffset={-from}
      animatedProps={props}
    />
  );
}

// ------------------------------------------------------------------ NO14 · the trial, drawn as a line

/** Today, the reminder and the last day of the free trial, as long as Google Play says it is. */
export function TrialLine({ play, days }: { play: boolean; days: number }) {
  const { c, t } = useTheme();
  const motion = useMotionOn();
  const on = play && motion;
  const p = useSharedValue(on ? 0 : 1);
  const bell = useSharedValue(0);
  useEffect(() => {
    if (!on) return;
    p.value = withDelay(200, withTiming(1, { duration: 1200, easing: Easing.out(Easing.cubic) }));
    bell.value = withDelay(1100, withSequence(withTiming(1, { duration: 120 }), withTiming(-1, { duration: 160 }), withTiming(0.6, { duration: 140 }), withTiming(0, { duration: 160 })));
  }, [on, p, bell]);
  const line = useAnimatedStyle(() => ({ transform: [{ scaleX: p.value }] }));
  const ring = useAnimatedStyle(() => ({ transform: [{ rotate: `${18 * bell.value}deg` }] }));
  const remind = Math.max(1, days - Math.round(TRIAL_REMINDER_MS / (24 * 60 * 60 * 1000)));
  const points = [
    { day: tr('Today'), text: tr('Everything on'), color: MINT },
    { day: tr('Day {n}', { n: remind }), text: tr('We remind you'), color: AMBER },
    { day: tr('Day {n}', { n: days }), text: tr('You decide'), color: '#A78BFA' },
  ];
  return (
    <View style={[styles.trial, { borderColor: c.glassBorder, backgroundColor: c.glass }]} accessible accessibilityLabel={tr('Today everything is on. On day {remind} we remind you. On day {last} you decide.', { remind, last: days })}>
      <View style={styles.trialTrack}>
        <Animated.View style={[styles.trialLine, { transformOrigin: 'left' }, line]} />
      </View>
      <View style={styles.trialPoints}>
        {points.map((pt, i) => (
          <View key={pt.day} style={[styles.trialPoint, { alignItems: i === 0 ? 'flex-start' : i === 1 ? 'center' : 'flex-end' }]}>
            {i === 1 ? (
              <Animated.View style={[styles.bell, ring]}>
                <Icon name="alert" size={14} color={AMBER} />
              </Animated.View>
            ) : (
              <View style={styles.bell} />
            )}
            <View style={[styles.trialDot, { backgroundColor: pt.color }]} />
            <Text style={[t.caption, { fontWeight: '700', color: c.textPrimary }]}>{pt.day}</Text>
            <Text style={[t.caption, { fontSize: 11, color: c.textMuted, textAlign: i === 0 ? 'left' : i === 1 ? 'center' : 'right' }]}>{pt.text}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ------------------------------------------------------------------ NO14 · free against Premium, row by row

export function FreeVsPremium({ play }: { play: boolean }) {
  const { c, t } = useTheme();
  const yes = '✓';
  const rows: [string, string, string][] = [
    [tr('A pause before your apps'), trCount(FREE_LIMITS.scrollApps, '{n} app', '{n} apps'), tr('All apps')],
    [tr('Blocks with set times'), String(FREE_LIMITS.schedules), tr('Unlimited')],
    [tr('Focus now'), tr('{m} min', { m: FREE_LIMITS.focusMinutes }), tr('Any length')],
    [tr('Strict mode: no way around it'), '–', yes],
    ...(FEATURES.doomscroll ? [[tr('Scroll limit: a pause mid-scroll'), tr('{m} min', { m: 15 }), tr('Your own time')] as [string, string, string]] : []),
    [FEATURES.ai ? tr('Websites, and Think first on AI sites') : tr('Websites in your browser'), '–', yes],
    [tr('Your full weekly report'), '–', yes],
  ];
  return (
    <View style={[styles.table, { borderColor: c.glassBorder, backgroundColor: c.glass }]}>
      <View style={styles.tableRow}>
        <View style={{ flex: 1.7 }} />
        <Text style={[t.label, styles.tableCell, { color: c.textMuted }]}>{tr('Free')}</Text>
        <Text style={[t.label, styles.tableCell, { color: c.accent }]}>{tr('Premium')}</Text>
      </View>
      {rows.map(([name, free, premium], i) => (
        <Reveal key={name} play={play} delay={300 + i * 160} style={[styles.tableRow, styles.tableLine, { borderTopColor: c.hairline }]}>
          <View accessible accessibilityLabel={tr('{feature}: free {free}, Premium {premium}', { feature: name, free: free === '–' ? tr('no') : free, premium })} style={styles.tableAccess}>
            <Text style={[t.caption, { flex: 1.7, fontSize: 13, color: c.textPrimary }]}>{name}</Text>
            <Text style={[t.caption, styles.tableCell, { fontSize: 13, color: c.textMuted }]}>{free}</Text>
            <Text style={[t.caption, styles.tableCell, { fontSize: 13, fontWeight: '700', color: premium === yes ? c.accent : c.textPrimary }]}>{premium}</Text>
          </View>
        </Reveal>
      ))}
    </View>
  );
}

/** A number that counts up, as text. */
export function CountUpText({ to, format, play, delay = 0, style }: { to: number; format: (n: number) => string; play: boolean; delay?: number; style?: object }) {
  const n = useCountUp(to, play, delay, 1400);
  return <Text style={style}>{format(n)}</Text>;
}

const styles = StyleSheet.create({
  orbit: { height: 300, alignItems: 'center', justifyContent: 'center' },
  orbitIcon: { position: 'absolute' },
  orbitRing: { position: 'absolute', width: 260, height: 260, borderRadius: 130, borderWidth: 2, borderColor: 'rgba(167,139,250,0.5)' },
  hiddenWeek: { borderWidth: 1, borderRadius: 22, padding: 16, height: 170, justifyContent: 'center' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 130 },
  barSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 8, backgroundColor: 'rgba(167,139,250,0.55)' },
  lockPill: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 18, padding: 10 },
  hintPhone: { width: 150, borderRadius: 12, backgroundColor: '#121316', padding: 8, gap: 4 },
  hintRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 4, borderRadius: 6 },
  hintIcon: { width: 14, height: 14, borderRadius: 4 },
  hintLine: { height: 6, width: '70%', borderRadius: 3, backgroundColor: '#3C4043' },
  toggle: { width: 34, height: 16, borderRadius: 8, justifyContent: 'center', paddingHorizontal: 2 },
  toggleKnob: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#FFFFFF' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
  cell: { borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.07)', overflow: 'hidden' },
  cellAmber: { position: 'absolute', right: 0, top: 0, bottom: 0, backgroundColor: AMBER },
  cellMint: { position: 'absolute', right: 0, top: 0, bottom: 0, backgroundColor: MINT },
  moves: { alignItems: 'center', gap: 14, paddingVertical: 8 },
  storyBars: { flexDirection: 'row', gap: 5, alignSelf: 'stretch' },
  storyTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  storyFill: { height: 3, backgroundColor: '#F3F6FF' },
  moveArt: { height: 190, alignItems: 'center', justifyContent: 'center' },
  holdWrap: { alignItems: 'center', gap: 12 },
  holdGlow: { position: 'absolute', backgroundColor: 'rgba(52,211,153,0.4)' },
  holdInside: { alignItems: 'center', justifyContent: 'center', paddingBottom: '6%' },
  trial: { borderWidth: 1, borderRadius: 20, padding: 14, paddingTop: 30 },
  trialTrack: { position: 'absolute', left: 21, right: 21, top: 54, height: 2, backgroundColor: 'rgba(255,255,255,0.08)' },
  trialLine: { height: 2, backgroundColor: '#A78BFA' },
  trialPoints: { flexDirection: 'row' },
  trialPoint: { flex: 1, gap: 3 },
  trialDot: { width: 14, height: 14, borderRadius: 7 },
  bell: { height: 18, justifyContent: 'center' },
  table: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7 },
  tableLine: { borderTopWidth: StyleSheet.hairlineWidth },
  tableAccess: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  tableCell: { flex: 0.8, textAlign: 'center' },
});
