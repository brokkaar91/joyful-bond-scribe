import React, { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import {
  AppIcon,
  BreathingShield,
  EmergencyOpen,
  GlassButton,
  PauseLayout,
  PrimaryButton,
  TodayCard,
  VioletButton,
} from '@/components';
import { openCountToday } from '@/db/repositories';
import { appName } from '@/lib/appName';
import { doneUntil } from '@/lib/doneForToday';
import { formatClock, formatDecimal, formatDuration } from '@/lib/format';
import { DEFAULT_DOOMSCROLL, metersLabel } from '@/lib/doomscroll';
import { sleepLeftMin } from '@/lib/scrollStory';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { doomscrollChoice, willDim } from '@/services/doomscroll';
import * as systemUsage from '@/services/usage';
import { closeForToday } from '@/services/doneForToday';
import { leavePause, openInEmergency } from '@/services/foregroundWatcher';
import { useAppIcons } from '@/store/icons';
import { usePause } from '@/store/pause';
import { tr } from '@/i18n';

/** What the preview pretends was spent in the app today. */
const DEMO_TODAY = { minutes: 72, opens: 2 };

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
 * how long and how far the thumb went, or late in the evening, with an alarm set,
 * how much sleep is left. The card has today's minutes and opens, like every
 * pause; the question how it felt is gone (2026-12-25). The
 * shield breathes a little longer each time (8, 16, 24 seconds) before
 * "5 more minutes"; "Do something else" is always right there, and "Done for
 * today" closes the app until 06:00. Never a lecture.
 */
export default function DoomscrollPause() {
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
  const [today, setToday] = useState<{ minutes: number; opens: number } | null>(demo ? DEMO_TODAY : null);
  const [busy, setBusy] = useState(false);
  const [dims, setDims] = useState(false);
  const [alarm, setAlarm] = useState<Date | null>(demo ? nextAt(params.alarm) : null);

  // The same two numbers as on the pause when an app opens.
  useEffect(() => {
    if (demo || !pkg) return;
    void Promise.all([systemUsage.today(), openCountToday(pkg)])
      .then(([day, opens]) => setToday({ minutes: day.perPackage[pkg] ?? 0, opens: Math.max(1, opens) }))
      .catch(() => undefined);
  }, [demo, pkg]);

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
    await doomscrollChoice('stop');
    await leavePause('home');
  }

  async function doneForToday() {
    if (busy) return;
    if (demo || !pkg) {
      router.back();
      return;
    }
    setBusy(true);
    await doomscrollChoice('stop');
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
    await doomscrollChoice('more');
    await leavePause('app');
  }

  async function more() {
    if (busy || paused) return;
    if (demo) {
      router.back();
      return;
    }
    setBusy(true);
    await doomscrollChoice('more');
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
  }, []);

  // Under 20 m the distance says little; then the minutes tell it.
  const measured = meters >= 20;
  const sleep = late ? sleepLeftMin(new Date(), alarm) : null;
  const sub =
    sleep !== null
      ? tr('{minutes} minutes without a break. Stop now and you still get {time} of sleep. Breathe along, then you choose.', {
          minutes,
          time: formatDuration(sleep),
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
      {today && today.minutes > 0 ? <TodayCard appLabel={app} minutes={today.minutes} opens={today.opens} /> : null}
    </PauseLayout>
  );
}
