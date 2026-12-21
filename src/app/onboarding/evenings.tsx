import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { Icon, OnboardingStep, Reveal, StrictShield, useIntro, useMotionOn } from '@/components';
import { saveDeepPauseSchedule } from '@/db/repositories';
import { appName } from '@/lib/appName';
import { formatClock, formatDuration, formatHour } from '@/lib/format';
import { AFTER_EVENINGS, EVENING_BLOCK_ID, STEP } from '@/lib/onboardingSteps';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { useAppIcons } from '@/store/icons';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { useMeasured } from '@/store/onboarding';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/** The evening block this step sets up: every night from 23:00 to 07:00. */
const CLOSE_HOUR = 23;
const OPEN_HOUR = 7;

/** Minutes from `from` until the alarm's time of day, the first time it comes after `from`. */
function minutesUntilAlarm(from: number, alarm: Date): number {
  const at = new Date(from);
  at.setHours(alarm.getHours(), alarm.getMinutes(), 0, 0);
  if (at.getTime() <= from) at.setDate(at.getDate() + 1);
  return Math.round((at.getTime() - from) / 60_000);
}

/**
 * NO9 — two evenings: last night, as Android logged it (TikTok until 00:48),
 * against tonight with the apps closed at 23:00. Sleep only with the phone's
 * own next alarm, and only as "up to": we can't know when someone sleeps.
 * Shown only when last night really ran past 23:00; otherwise skipped.
 */
export default function EveningsStep() {
  const { c, t } = useTheme();
  const labels = useAppIcons((s) => s.labels);
  const measured = useMeasured();
  const play = useIntro();
  const [alarm, setAlarm] = useState<Date | null>(null);
  const late = measured?.lastNight ?? null;
  const apps = useUsage((s) => s.apps);
  const next = () => router.push(AFTER_EVENINGS);

  // "Close my apps at 23:00": an evening block for the apps chosen to pause.
  async function closeTonight() {
    const packages = apps.filter((a) => a.selected && a.category === 'scroll').map((a) => a.package);
    if (packages.length > 0) {
      await saveDeepPauseSchedule({
        id: EVENING_BLOCK_ID,
        label: tr('Evening'),
        days: [0, 1, 2, 3, 4, 5, 6],
        fromHour: CLOSE_HOUR,
        toHour: OPEN_HOUR,
        packages,
        unbreakable: false,
        enabled: true,
      });
      await syncNativeWatchLists().catch(() => undefined);
    }
    next();
  }

  const nothingToClose = !apps.some((a) => a.selected && a.category === 'scroll');
  useEffect(() => {
    if (measured && (!late || nothingToClose)) router.replace(AFTER_EVENINGS);
  }, [measured, late, nothingToClose]);

  useEffect(() => {
    void PauseLoopNative.getNextAlarm().then(setAlarm).catch(() => setAlarm(null));
  }, []);

  const tonight = useMemo(() => {
    const d = new Date();
    d.setHours(CLOSE_HOUR, 0, 0, 0);
    return d.getTime();
  }, []);

  if (!late || nothingToClose) return null;
  const app = appName(late.pkg, labels[late.pkg]);
  const sleepLast = alarm ? minutesUntilAlarm(late.end, alarm) : null;
  const sleepTonight = alarm ? minutesUntilAlarm(tonight, alarm) : null;
  const most = Math.max(sleepLast ?? 0, sleepTonight ?? 0, 1);

  return (
    <OnboardingStep step={STEP.evenings} title={tr('Tonight can end differently')} ctaLabel={tr('Close my apps at {time}', { time: formatHour(CLOSE_HOUR) })} onContinue={() => void closeTonight()} skipLabel={tr('Not now')} onSkip={next}>
      <View style={[styles.card, { backgroundColor: '#0B0D1A', borderColor: c.glassBorder }]}>
        <View style={styles.head}>
          <Text style={[t.label, { color: c.textMuted }]}>{tr('Last night')}</Text>
          <Text style={[t.display, { fontSize: 24, lineHeight: 28, color: c.textPrimary }]}>{formatClock(new Date(late.end))}</Text>
        </View>
        <View style={styles.art}>
          <GlowingPhone />
        </View>
        <Text style={[t.body, { fontSize: 14, color: c.textSecondary }]}>{tr('Still on {app}, from your phone’s own log.', { app })}</Text>
        {sleepLast !== null ? <SleepBar label={tr('Sleep before your alarm')} minutes={sleepLast} share={sleepLast / most} color="rgba(243,179,122,0.6)" play={play} delay={600} /> : null}
      </View>

      <Reveal play={play} delay={1800}>
        <View style={[styles.card, { backgroundColor: '#0E1430', borderColor: 'rgba(110,231,183,0.3)' }]}>
          <View style={styles.head}>
            <Text style={[t.label, { color: c.accent }]}>{tr('Tonight')}</Text>
            <Text style={[t.display, { fontSize: 24, lineHeight: 28, color: c.textPrimary }]}>{formatHour(CLOSE_HOUR)}</Text>
          </View>
          <View style={styles.art}>
            <Reveal play={play} delay={2300} kind="pop">
              <StrictShield size={72} solid>
                <Icon name="moon" size={24} color="#F3D9A8" />
              </StrictShield>
            </Reveal>
          </View>
          <Text style={[t.body, { fontSize: 14, color: c.textSecondary }]}>{tr('{app} closes at {time}. Calls and messages still come through.', { app, time: formatHour(CLOSE_HOUR) })}</Text>
          {sleepTonight !== null ? (
            <SleepBar label={tr('Up to, before your alarm')} minutes={sleepTonight} share={sleepTonight / most} color={c.accent} play={play} delay={2600} />
          ) : null}
        </View>
      </Reveal>
    </OnboardingStep>
  );
}

function GlowingPhone() {
  const motion = useMotionOn();
  const v = useSharedValue(motion ? 0.4 : 0.8);
  useEffect(() => {
    if (!motion) return;
    v.value = withRepeat(
      withSequence(withTiming(1, { duration: 300 }), withTiming(0.45, { duration: 500, easing: Easing.out(Easing.quad) }), withTiming(0.95, { duration: 260 }), withTiming(0.55, { duration: 900 })),
      -1,
    );
  }, [motion, v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value }));
  return <Animated.View style={[styles.phone, style]} />;
}

function SleepBar({ label, minutes, share, color, play, delay }: { label: string; minutes: number; share: number; color: string; play: boolean; delay: number }) {
  const { c, t } = useTheme();
  return (
    <View style={{ gap: 6 }} accessible accessibilityLabel={`${label}: ${formatDuration(minutes)}`}>
      <View style={styles.head}>
        <Text style={[t.caption, { color: c.textSecondary }]}>{label}</Text>
        <Text style={[t.caption, { fontWeight: '700', color: c.textPrimary }]}>{formatDuration(minutes)}</Text>
      </View>
      <View style={[styles.track, { backgroundColor: c.track }]}>
        <Reveal play={play} delay={delay} duration={1100} kind="growX" style={[styles.fill, { width: `${Math.round(Math.max(0.05, Math.min(1, share)) * 100)}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 22, padding: space.base, gap: space.sm },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  art: { height: 96, alignItems: 'center', justifyContent: 'center' },
  phone: { width: 52, height: 88, borderRadius: 12, backgroundColor: '#6B9BF0', shadowColor: '#78B4FF', shadowOpacity: 0.9, shadowRadius: 24, elevation: 12 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
});
