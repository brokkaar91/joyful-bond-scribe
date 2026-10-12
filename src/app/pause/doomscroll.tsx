import React, { useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppIcon,
  BreathingShield,
  FactCard,
  FeedBrake,
  GlassButton,
  GlassCard,
  Icon,
  IntroStage,
  PrimaryButton,
  Reveal,
  ScreenBackground,
  useCountUp,
  useIntro,
} from '@/components';
import { FACTS } from '@/data/facts';
import { appName } from '@/lib/appName';
import { formatClock, formatDecimal, formatDuration } from '@/lib/format';
import { DEFAULT_DOOMSCROLL, metersLabel, type Mood } from '@/lib/doomscroll';
import { distanceStory, sleepStory } from '@/lib/scrollStory';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { doomscrollChoice } from '@/services/doomscroll';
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

const SLEEP_FACTS = FACTS.filter((f) => f.theme === 'sleep');
/** By day: what scrolling does to mood and attention. */
const DAY_FACTS = FACTS.filter((f) => f.theme === 'scroll' || f.theme === 'mood' || f.theme === 'attention');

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
 * the thumb scrolled is the headline, next to something you can picture ("94 m,
 * almost a football pitch"). Late at night it turns to sleep: when the alarm
 * goes off and what stopping now is worth, with a sourced sleep fact. The
 * shield breathes a little longer each time (8, 16, 24 seconds) before "5 more
 * minutes"; "Stop scrolling" is always right there. Never a block, never a
 * lecture.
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
  const [alarm, setAlarm] = useState<Date | null>(demo ? nextAt(params.alarm) : null);

  // The phone's own next alarm, for "stop now: 7h 09m of sleep".
  useEffect(() => {
    if (!late || demo) return;
    void PauseLoopNative.getNextAlarm().then(setAlarm);
  }, [late, demo]);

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

  const story = distanceStory(meters);
  const distance = metersLabel(meters, formatDecimal);
  // By day the distance counts up to what the thumb did.
  const counted = useCountUp(Math.round(meters), play && !late, INTRO_MS, 1300);
  const shownDistance = counted === Math.round(meters) ? distance : metersLabel(counted, formatDecimal);
  const sleep = late ? sleepStory(new Date(), alarm, minutes) : null;
  // A different fact each day, and each pause of the day.
  const facts = late ? SLEEP_FACTS : DAY_FACTS;
  const fact = facts.length > 0 ? facts[(new Date().getDate() * 3 + loops) % facts.length]! : null;

  const title = late
    ? sleep
      ? tr('Stopping now means {minutes} more minutes of sleep.', { minutes })
      : tr('Still scrolling at this hour?')
    : story
      ? tr('Your thumb scrolled {distance}.', { distance: shownDistance })
      : tr('{minutes} minutes in {app}', { minutes, app });
  const body = late
    ? story
      ? tr('Your thumb already scrolled {distance}: {phrase}.', { distance, phrase: story.phrase })
      : tr('{minutes} minutes in {app}, and the night is getting shorter.', { minutes, app })
    : story
      ? tr('In {minutes} minutes without a break: {phrase}.', { minutes, phrase: story.phrase })
      : tr('Without a break. Fine if you chose it — did you?');

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          // Distance or sleep, a fact, the breath and the question: one screen.
          { gap: space.sm, paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.xl },
        ]}
      >
        <View style={styles.top}>
          {pkg ? <AppIcon packageName={pkg} label={app} size={32} /> : null}
          <Text numberOfLines={1} style={[t.bodyMedium, { flex: 1, color: c.textSecondary }]}>
            {app}
          </Text>
          <Text style={[t.caption, { color: c.textMuted }]}>{demo ? tr('ScreenLimit · preview') : tr('Doomscroll limit')}</Text>
        </View>

        {late && alarm ? (
          <Reveal play={play} delay={INTRO_MS} style={styles.alarm}>
            <Icon name="moon" size={20} color={c.amber} />
            <Text style={[t.bodyMedium, { fontSize: 15, color: c.amber }]}>
              {tr('Your alarm goes off at {time}', { time: formatClock(alarm) })}
            </Text>
          </Reveal>
        ) : null}

        <Reveal play={play} delay={INTRO_MS + 100} style={styles.hero}>
          <Text accessibilityRole="header" style={[t.display, { fontSize: 28, lineHeight: 32, color: c.textPrimary }]}>
            {title}
          </Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{body}</Text>
        </Reveal>

        <Reveal play={play} delay={INTRO_MS + 300} style={styles.rest}>

        {sleep ? (
          <GlassCard style={[styles.card, { borderColor: 'rgba(243,179,122,0.3)' }]}>
            <Bar label={tr('Stop now')} value={tr('{time} of sleep', { time: formatDuration(sleep.stopNowMin) })} share={1} color={c.amber} strong play={play} />
            <Bar
              label={tr('Another {minutes} minutes', { minutes })}
              value={tr('{time} of sleep', { time: formatDuration(sleep.laterMin) })}
              share={sleep.laterMin / sleep.stopNowMin}
              color="rgba(243,179,122,0.45)"
              play={play}
            />
          </GlassCard>
        ) : !late && story ? (
          <GlassCard style={styles.card}>
            <Bar
              label={tr('You, now')}
              value={distance}
              share={meters / Math.max(meters, story.landmark.meters)}
              color={c.violetText}
              strong
              play={play}
            />
            <Bar
              label={capitalize(story.landmark.name)}
              value={metersLabel(story.landmark.meters, formatDecimal)}
              share={story.landmark.meters / Math.max(meters, story.landmark.meters)}
              color="rgba(255,255,255,0.22)"
              play={play}
            />
          </GlassCard>
        ) : null}

        {fact ? <FactCard fact={fact} compact /> : null}

        <View style={styles.breathe} accessibilityLiveRegion="polite">
          {ready ? <BreathingShield seconds={breathe} size={64} showLabel={false} /> : <View style={styles.shieldPlace} />}
          <Text style={[t.body, { flex: 1, fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>
            {left > 0
              ? tr('Take a breath. The longer you keep going, the longer this pause gets.')
              : tr('Your call now.')}
          </Text>
        </View>

        <GlassCard style={styles.card}>
          <Text accessibilityRole="header" style={[t.heading, { fontSize: 15, color: c.textPrimary }]}>
            {tr('Do you feel better than when you started?')}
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
        </GlassCard>

        <View style={styles.spacer} />

        <PrimaryButton label={late ? tr('Good night — stop scrolling') : tr('Stop scrolling')} onPress={() => void stop()} />
        <GlassButton
          label={left > 0 ? tr('5 more minutes · {seconds} s', { seconds: left }) : tr('5 more minutes')}
          disabled={left > 0 || busy}
          onPress={() => void more()}
        />
        </Reveal>
      </ScrollView>
      <IntroStage play={play} hold={INTRO_MS - 250}>
        <FeedBrake play={play} night={late} />
      </IntroStage>
    </ScreenBackground>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** One labelled bar: the distance or the sleep, next to what it is compared with. */
function Bar({
  label,
  value,
  share,
  color,
  strong = false,
  play = false,
}: {
  label: string;
  value: string;
  share: number;
  color: string;
  strong?: boolean;
  /** Grow the bar from the left once the screen has filled in. */
  play?: boolean;
}) {
  const { c, t } = useTheme();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.bar}>
      <View style={styles.barHead}>
        <Text style={[t.caption, { fontSize: 13, color: strong ? c.textPrimary : c.textSecondary }]}>{label}</Text>
        <Text style={[t.caption, { fontSize: 13, fontWeight: '700', color: strong ? c.textPrimary : c.textSecondary }]}>{value}</Text>
      </View>
      <View style={styles.track}>
        <Reveal
          play={play}
          delay={INTRO_MS + 500}
          duration={1100}
          kind="growX"
          style={[styles.fill, { width: `${Math.round(Math.min(1, Math.max(0.04, share)) * 100)}%`, backgroundColor: color }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: space.md, paddingHorizontal: space.xl },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  alarm: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  hero: { gap: 6 },
  card: { gap: space.sm, borderRadius: 22 },
  bar: { gap: 4 },
  barHead: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.06)', overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5 },
  moods: { flexDirection: 'row', gap: space.sm },
  mood: { flex: 1, minHeight: MIN_TOUCH, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  spacer: { flexGrow: 1, minHeight: space.md },
  breathe: { flexDirection: 'row', alignItems: 'center', gap: space.base },
  rest: { flexGrow: 1, gap: space.sm },
  shieldPlace: { width: 64, height: 75 },
});
