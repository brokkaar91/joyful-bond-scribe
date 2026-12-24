import React, { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppIcon,
  FeedBrake,
  GlassButton,
  Icon,
  IntroStage,
  PrimaryButton,
  Reveal,
  ScreenBackground,
  VioletButton,
  useCountUp,
  useIntro,
} from '@/components';
import { appName } from '@/lib/appName';
import { doneUntil } from '@/lib/doneForToday';
import { formatClock, formatDecimal, formatDuration } from '@/lib/format';
import { DEFAULT_DOOMSCROLL, metersLabel, type Mood } from '@/lib/doomscroll';
import { sleepStory } from '@/lib/scrollStory';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { doomscrollChoice, willDim } from '@/services/doomscroll';
import { closeForToday } from '@/services/doneForToday';
import { leavePause } from '@/services/foregroundWatcher';
import { useAppIcons } from '@/store/icons';
import { usePause } from '@/store/pause';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

const MOODS: { id: Mood; label: string }[] = [
  { id: 'better', get label() { return tr('Better'); } },
  { id: 'same', get label() { return tr('The same'); } },
  { id: 'worse', get label() { return tr('Worse'); } },
];

/** How long the feed brakes or the moon rises before the screen fills in. */
const INTRO_MS = 2700;

/** "07:30" → the next time the clock shows it (the web preview's made-up alarm). */
function nextAt(clock: string | undefined): Date | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(clock ?? '');
  if (!m) return null;
  const at = new Date();
  at.setHours(Number(m[1]), Number(m[2]), 0, 0);
  if (at.getTime() <= Date.now()) at.setDate(at.getDate() + 1);
  return at;
}

/**
 * The Doomscroll limit's pause, over an app someone has been scrolling in for
 * a long, unbroken stretch (Geoff, 2026-09-28: D1 + D3). By day the distance
 * the thumb scrolled is the headline (no landmark next to it since
 * 2026-10-13). Late at night it turns to sleep: when the alarm
 * goes off and what stopping now is worth. The shield breathes a little longer
 * each time (8, 16, 24 seconds) before "5 more minutes"; "Stop scrolling" is
 * always right there, and "Done for today" closes the app until 06:00
 * (2026-12-24, when the facts moved to Insights). Never a lecture.
 */
export default function DoomscrollPause() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    package?: string;
    label?: string;
    minutes?: string;
    loops?: string;
    meters?: string;
    late?: string;
    demo?: string;
    alarm?: string;
  }>();
  const demo = params.demo === '1';

  const pkg = params.package ?? '';
  const labels = useAppIcons((s) => s.labels);
  const app = pkg ? appName(pkg, params.label, labels[pkg]) : params.label || tr('this app');
  const minutes = Number(params.minutes) || DEFAULT_DOOMSCROLL.afterMin;
  const loops = Math.min(3, Math.max(1, Number(params.loops) || 1));
  const meters = Number(params.meters) || 0;
  const late = params.late === '1';
  const breathe = 8 * loops;

  // BS2/BS3: the feed brakes (by day) or the moon comes up (at night) first;
  // the breath and its seconds start when that has passed.
  const play = useIntro();
  const [ready, setReady] = useState(!play);
  const [left, setLeft] = useState(breathe);
  const [mood, setMood] = useState<Mood | null>(null);
  const [busy, setBusy] = useState(false);
  const [dims, setDims] = useState(false);
  const [alarm, setAlarm] = useState<Date | null>(demo ? nextAt(params.alarm) : null);

  // The phone's own next alarm, for "stop now: 7h 09m of sleep".
  useEffect(() => {
    if (!late || demo) return;
    void PauseLoopNative.getNextAlarm().then(setAlarm);
  }, [late, demo]);

  // One line of explanation at a time: on the first pause what "5 more minutes"
  // does to the screen, from the second on why the pause takes longer.
  const first = loops === 1;
  useEffect(() => {
    if (first) void willDim().then(setDims, () => undefined);
  }, [first]);

  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => setReady(true), INTRO_MS);
    return () => clearTimeout(timer);
  }, [ready]);

  useEffect(() => {
    if (!ready || left <= 0) return;
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [left, ready]);

  async function stop() {
    if (busy) return;
    if (demo) {
      router.back();
      return;
    }
    setBusy(true);
    await doomscrollChoice('stop', mood);
    await leavePause('home');
  }

  async function doneForToday() {
    if (busy) return;
    if (demo || !pkg) {
      router.back();
      return;
    }
    setBusy(true);
    await doomscrollChoice('stop', mood);
    await closeForToday(pkg);
    await leavePause('home');
  }

  async function more() {
    if (busy || left > 0) return;
    if (demo) {
      router.back();
      return;
    }
    setBusy(true);
    await doomscrollChoice('more', mood);
    // No regular pause on the way back in: this was the choice.
    await usePause.getState().grantGrace(pkg, new Date(Date.now() + (DEFAULT_DOOMSCROLL.repeatMin + 1) * 60_000));
    await leavePause('app');
  }

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void stop();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood]);

  // Under 20 m the distance says little; then the minutes tell it.
  const measured = meters >= 20;
  const distance = metersLabel(meters, formatDecimal);
  // By day the distance counts up to what the thumb did.
  const counted = useCountUp(Math.round(meters), play && !late, INTRO_MS, 1300);
  const shownDistance = counted === Math.round(meters) ? distance : metersLabel(counted, formatDecimal);
  const sleep = late ? sleepStory(new Date(), alarm, minutes) : null;

  const tint = late ? c.amber : c.accent;
  const lead = measured
    ? tr('{minutes} minutes without a break · {distance} scrolled', { minutes, distance: shownDistance })
    : tr('{minutes} minutes without a break in {app}', { minutes, app });

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          // DS1 (Geoff, 2026-12-07): the breath is the centre of the screen.
          { paddingTop: insets.top + space.lg, paddingBottom: space.md },
        ]}
      >
        <View style={styles.top}>
          {pkg ? <AppIcon packageName={pkg} label={app} size={32} /> : null}
          <Text numberOfLines={1} style={[t.bodyMedium, { flex: 1, color: c.textSecondary }]}>
            {app}
          </Text>
          <Text style={[t.caption, { color: c.textMuted }]}>
            {demo ? tr('ScreenLimit · preview') : late ? formatClock(new Date()) : tr('Scroll limit')}
          </Text>
        </View>

        <Reveal play={play} delay={INTRO_MS} style={styles.hero}>
          {late && alarm ? (
            <View style={styles.alarm}>
              <Icon name="moon" size={18} color={c.amber} />
              <Text style={[t.bodyMedium, { fontSize: 15, color: c.amber }]}>
                {tr('Your alarm goes off at {time}', { time: formatClock(alarm) })}
              </Text>
            </View>
          ) : (
            <Text accessibilityRole="header" style={[t.body, styles.center, { fontSize: 14, color: c.textSecondary }]}>
              {lead}
            </Text>
          )}
        </Reveal>

        <Reveal play={play} delay={INTRO_MS + 100} style={styles.ringWrap}>
          <BreathRing total={breathe} left={left} color={tint} night={late} />
          {late || first ? null : (
            <Text style={[t.body, styles.center, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>
              {left > 0 ? tr('The longer you keep going, the longer this pause gets.') : tr('Your call now.')}
            </Text>
          )}
        </Reveal>

        <Reveal play={play} delay={INTRO_MS + 300} style={styles.rest}>
          {sleep ? (
            <View style={styles.tiles}>
              <SleepTile label={tr('Stop now')} time={formatDuration(sleep.stopNowMin)} strong />
              <SleepTile label={tr('Another {minutes} minutes', { minutes })} time={formatDuration(sleep.laterMin)} />
            </View>
          ) : null}

          {late ? null : (
            <View style={styles.question}>
              <Text accessibilityRole="header" style={[t.heading, { fontSize: 14, color: c.textPrimary }]}>
                {tr('Feel better than when you started?')}
              </Text>
              <View accessibilityRole="radiogroup" style={styles.moods}>
                {MOODS.map((m) => {
                  const on = mood === m.id;
                  return (
                    <Pressable
                      key={m.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => setMood(on ? null : m.id)}
                      style={[
                        styles.mood,
                        {
                          backgroundColor: on ? c.accentTint : 'rgba(255,255,255,0.05)',
                          borderColor: on ? c.accentBorder : 'rgba(255,255,255,0.14)',
                        },
                      ]}
                    >
                      <Text style={[t.bodyMedium, { fontSize: 15, color: on ? c.textPrimary : c.textSecondary }]}>{m.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

        </Reveal>
      </ScrollView>
      {/* Both choices stay in view on a small phone, too. */}
      <Reveal play={play} delay={INTRO_MS + 300} style={[styles.actions, { paddingBottom: insets.bottom + space.base }]}>
          <PrimaryButton label={late ? tr('Good night — stop scrolling') : tr('Stop scrolling')} onPress={() => void stop()} />
          <GlassButton
            label={left > 0 ? tr('5 more minutes · {seconds} s', { seconds: left }) : tr('5 more minutes')}
            disabled={left > 0 || busy}
            onPress={() => void more()}
          />
          {/* Said before it happens: a screen that goes dark by itself looks broken. Right
              under the button it is about. */}
          {dims && (
            <Text style={[t.caption, styles.dims, { color: c.textSecondary }]}>
              {tr('Your screen then slowly gets darker, until you leave the app.')}
            </Text>
          )}
          <VioletButton label={tr('Done for today')} accessibilityHint={tr('{app} stays closed until {time}', { app, time: formatClock(doneUntil(new Date())) })} disabled={busy} onPress={() => void doneForToday()} />
      </Reveal>
      <IntroStage play={play} hold={INTRO_MS - 250}>
        <FeedBrake play={play} night={late} />
      </IntroStage>
    </ScreenBackground>
  );
}

const RING = 220;
/** On a short screen, so the question under it stays clear of the three buttons. */
const RING_SHORT = 164;
const SHORT_SCREEN = 740;
const STROKE = 10;
const RADIUS = (RING - STROKE) / 2 - 1;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * DS1's ring: it fills as the seconds run out, and says when to breathe in
 * and out (four seconds each). The fill glides between seconds.
 */
function BreathRing({ total, left, color, night }: { total: number; left: number; color: string; night: boolean }) {
  const { c, t, reducedMotion: reduce } = useTheme();
  const size = useWindowDimensions().height < SHORT_SCREEN ? RING_SHORT : RING;
  const around = 2 * Math.PI * RADIUS;
  const done = useRef(new Animated.Value(0)).current;
  const gone = total - left;

  useEffect(() => {
    const to = total > 0 ? gone / total : 1;
    if (reduce) {
      done.setValue(to);
      return;
    }
    const run = Animated.timing(done, { toValue: to, duration: 950, easing: Easing.linear, useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [gone, total, reduce, done]);

  const phase = left <= 0 ? tr('Your call') : Math.floor(gone / 4) % 2 === 0 ? tr('Breathe in') : tr('Breathe out');
  const offset = done.interpolate({ inputRange: [0, 1], outputRange: [around, 0] });

  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={left > 0 ? `${phase}. ${tr('{seconds} seconds left', { seconds: left })}` : phase}
      style={[styles.ring, { width: size, height: size }]}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${RING} ${RING}`}>
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={RADIUS}
          fill={night ? 'rgba(243,179,122,0.05)' : 'rgba(52,211,153,0.06)'}
          stroke="rgba(255,255,255,0.10)"
          strokeWidth={STROKE}
        />
        <AnimatedCircle
          cx={RING / 2}
          cy={RING / 2}
          r={RADIUS}
          fill="none"
          stroke={color}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${around} ${around}`}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
        />
      </Svg>
      <View style={styles.ringText} pointerEvents="none">
        <Text style={[t.bodyMedium, { fontSize: 14, color: night ? '#FCD9B8' : '#A7F3D0' }]}>{phase}</Text>
        <Text style={[t.display, { fontSize: size * 0.29, lineHeight: size * 0.31, color: c.textPrimary }]}>{Math.max(0, left)}</Text>
        <Text style={[t.caption, { fontSize: 13, color: c.textSecondary }]}>{tr('seconds')}</Text>
      </View>
    </View>
  );
}

/** At night: the sleep if you stop now, or after another stretch. */
function SleepTile({ label, time, strong = false }: { label: string; time: string; strong?: boolean }) {
  const { c, t } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${tr('{time} of sleep', { time })}`}
      style={[
        styles.tile,
        strong
          ? { backgroundColor: 'rgba(243,179,122,0.12)', borderColor: 'rgba(243,179,122,0.45)' }
          : { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.12)' },
      ]}
    >
      <Text style={[t.caption, { fontSize: 12, fontWeight: '600', color: strong ? c.amber : c.textSecondary }]}>{label}</Text>
      <Text style={[t.display, { fontSize: 24, lineHeight: 28, color: strong ? c.textPrimary : c.textSecondary }]}>{time}</Text>
      <Text style={[t.caption, { fontSize: 12, color: c.textMuted }]}>{tr('of sleep')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: space.base, paddingHorizontal: space.xl },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  alarm: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  hero: { gap: 6 },
  center: { textAlign: 'center' },
  ringWrap: { alignItems: 'center', gap: space.md },
  ring: { alignItems: 'center', justifyContent: 'center' },
  ringText: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tiles: { flexDirection: 'row', gap: space.md },
  tile: { flex: 1, padding: 14, borderRadius: 18, borderWidth: 1, gap: 2 },
  question: { gap: space.sm },
  moods: { flexDirection: 'row', gap: space.sm },
  mood: { flex: 1, minHeight: MIN_TOUCH, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dims: { textAlign: 'center' },
  actions: { gap: 10, paddingHorizontal: space.xl, paddingTop: space.sm },
  rest: { flexGrow: 1, gap: space.base },
});
