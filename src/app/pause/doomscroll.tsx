import React, { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import {
  AppIcon,
  BreathingShield,
  EmergencyOpen,
  GlassButton,
  GlassCard,
  NumbersCard,
  PauseLayout,
  PrimaryButton,
  VioletButton,
} from '@/components';
import { appName } from '@/lib/appName';
import { doneUntil } from '@/lib/doneForToday';
import { formatClock, formatDecimal, formatDuration } from '@/lib/format';
import { DEFAULT_DOOMSCROLL, metersLabel, type Mood } from '@/lib/doomscroll';
import { sleepStory } from '@/lib/scrollStory';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { doomscrollChoice, willDim } from '@/services/doomscroll';
import { closeForToday } from '@/services/doneForToday';
import { leavePause, openInEmergency } from '@/services/foregroundWatcher';
import { useAppIcons } from '@/store/icons';
import { usePause } from '@/store/pause';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

const MOODS: { id: Mood; label: string }[] = [
  { id: 'better', get label() { return tr('Better'); } },
  { id: 'same', get label() { return tr('The same'); } },
  { id: 'worse', get label() { return tr('Worse'); } },
];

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
 * The Scroll limit's pause, over an app someone has been scrolling in for a
 * long, unbroken stretch (Geoff, 2026-09-28). It is the same screen as the
 * pause on opening (2026-12-25, `PauseLayout`): the line under the title says
 * how long and how far the thumb went, and the card asks how it felt. Late in
 * the evening, with an alarm set, the line and the card are about sleep. The
 * shield breathes a little longer each time (8, 16, 24 seconds) before
 * "5 more minutes"; "Do something else" is always right there, and "Done for
 * today" closes the app until 06:00. Never a lecture.
 */
export default function DoomscrollPause() {
  const { c, t } = useTheme();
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
  const seconds = 8 * loops;

  const [paused, setPaused] = useState(true);
  const [mood, setMood] = useState<Mood | null>(null);
  const [busy, setBusy] = useState(false);
  const [dims, setDims] = useState(false);
  const [alarm, setAlarm] = useState<Date | null>(demo ? nextAt(params.alarm) : null);

  // The phone's own next alarm, for "7h 09m of sleep if you stop now".
  useEffect(() => {
    if (!late || demo) return;
    void PauseLoopNative.getNextAlarm().then(setAlarm);
  }, [late, demo]);

  // On the first pause: what "5 more minutes" does to the screen.
  const first = loops === 1;
  useEffect(() => {
    if (first) void willDim().then(setDims, () => undefined);
  }, [first]);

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

  async function openNow() {
    if (busy) return;
    if (demo || !pkg) {
      router.back();
      return;
    }
    setBusy(true);
    if (!(await openInEmergency(pkg))) {
      setBusy(false);
      return;
    }
    await doomscrollChoice('more', mood);
    await leavePause('app');
  }

  async function more() {
    if (busy || paused) return;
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
  const sleep = late ? sleepStory(new Date(), alarm, minutes) : null;
  const sub =
    sleep && alarm
      ? tr('{minutes} minutes without a break, and your alarm goes off at {time}. Breathe along, then you choose.', {
          minutes,
          time: formatClock(alarm),
        })
      : !first
        ? tr('{minutes} minutes of scrolling by now, so this pause takes {seconds} s. Breathe along, then you choose.', { minutes, seconds })
        : measured
          ? tr('{minutes} minutes without a break, {distance} scrolled. Breathe along, then you choose.', {
              minutes,
              distance: metersLabel(meters, formatDecimal),
            })
          : tr('{minutes} minutes without a break. Breathe along, then you choose.', { minutes });

  return (
    <PauseLayout
      icon={pkg ? <AppIcon packageName={pkg} label={app} size={40} /> : null}
      name={app}
      feature={tr('Scroll limit')}
      emergency={<EmergencyOpen label={app} preview={demo} onConfirm={() => void openNow()} />}
      preview={demo}
      title={tr('A break from {app}', { app })}
      sub={sub}
      shield={<BreathingShield seconds={seconds} onDone={() => setPaused(false)} packageName={pkg} label={app} tone="green" />}
      actions={
        <>
          <PrimaryButton label={tr('Do something else')} onPress={() => void stop()} />
          <GlassButton
            // Said before it happens: a screen that goes dark by itself looks broken.
            label={paused ? tr('5 more minutes (after the pause)') : dims ? tr('5 more minutes, screen dims') : tr('5 more minutes')}
            disabled={paused || busy}
            onPress={() => void more()}
          />
          <VioletButton label={tr('Done for today')} accessibilityHint={tr('{app} stays closed until {time}', { app, time: formatClock(doneUntil(new Date())) })} disabled={busy} onPress={() => void doneForToday()} />
        </>
      }
    >
      {sleep ? (
        <NumbersCard
          label={tr('{now} of sleep if you stop now, {later} after {minutes} more minutes.', {
            now: formatDuration(sleep.stopNowMin),
            later: formatDuration(sleep.laterMin),
            minutes,
          })}
          first={{ value: formatDuration(sleep.stopNowMin), caption: tr('of sleep if you stop now') }}
          second={{ value: formatDuration(sleep.laterMin), caption: tr('after {minutes} more minutes', { minutes }) }}
        />
      ) : (
        <GlassCard style={styles.card}>
          <Text style={[t.bodyMedium, { fontSize: 15, color: c.textPrimary }]}>{tr('Feel better than when you started?')}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={tr('Feel better than when you started?')} style={styles.moods}>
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
      )}
    </PauseLayout>
  );
}

const styles = StyleSheet.create({
  // The same edges as the card on the pause when an app opens (NumbersCard).
  card: { borderRadius: 22, paddingVertical: space.md, paddingHorizontal: space.base, gap: space.sm },
  moods: { flexDirection: 'row', gap: space.sm },
  mood: { flex: 1, minHeight: MIN_TOUCH, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
