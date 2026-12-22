import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  Chip,
  DurationSlider,
  GlassCard,
  PrimaryButton,
  ProgressRing,
  SettingsScreen,
  Toggle,
} from '@/components';
import {
  currentDeepPauseSession,
  deleteDeepPauseSession,
  insertDeepPauseSession,
  listDeepPauseSchedules,
  setDeepPauseScheduleEnabled,
} from '@/db/repositories';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import {
  isSessionActive,
  remainingMs,
  startSession,
  type DeepPauseSchedule,
  type DeepPauseSession,
} from '@/lib/deepPause';
import { formatDuration } from '@/lib/format';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { useUsage } from '@/store/usage';
import { FREE_LIMITS, activeApps } from '@/lib/premium';
import { FOCUS_STOPS } from '@/lib/slider';
import { isPremium, requirePremium, usePremium } from '@/store/premium';
import { usePause } from '@/store/pause';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { refuseLockedSchedule } from '@/services/strictGuard';
import { tr } from '@/i18n';

/** F3 — Deep Pause: start one now, or schedule the hours that matter. */
export default function DeepPauseSettings() {
  const { c, t } = useTheme();
  const usage = useUsage();
  const baseline = useSettings((s) => s.baseline);
  const entitled = usePremium((s) => s.entitled);
  const [minutes, setMinutes] = useState(() => (isPremium() ? 50 : FREE_LIMITS.focusMinutes));
  const [unbreakable, setUnbreakable] = useState(false);
  const [session, setSession] = useState<DeepPauseSession | null>(null);
  const [schedules, setSchedules] = useState<DeepPauseSchedule[]>([]);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    void loadState();
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  async function loadState() {
    const [nextSchedules, active] = await Promise.all([
      listDeepPauseSchedules(),
      currentDeepPauseSession(),
    ]);
    setSchedules(nextSchedules);
    setSession(active);
  }

  async function start() {
    const packages = [...activeApps(usage.apps, entitled, baseline?.perAppDailyMinutes ?? {}, useSettings.getState().freeApp)];
    const next = startSession({
      label: tr('{minutes}-minute session', { minutes }),
      minutes,
      packages,
      unbreakable,
      now: new Date(),
    });
    await insertDeepPauseSession(next);
    // A Focus covers its apps at once, also one let in by "Open anyway" a moment ago.
    await usePause.getState().endGrace(next.packages);
    await PauseLoopNative.scheduleDeepPause(next.id, new Date(next.startedAt), new Date(next.endsAt));
    await syncNativeWatchLists();
    setSession(next);
  }

  async function stop() {
    if (!session) return;
    // An unbreakable session is not cancellable — that is what the user asked for.
    if (session.unbreakable) return;
    await deleteDeepPauseSession(session.id);
    await PauseLoopNative.cancelDeepPause(session.id);
    await syncNativeWatchLists();
    setSession(null);
  }

  async function toggleSchedule(schedule: DeepPauseSchedule) {
    if (refuseLockedSchedule(schedule)) return;
    await setDeepPauseScheduleEnabled(schedule.id, !schedule.enabled);
    await syncNativeWatchLists();
    await loadState();
  }

  const running = isSessionActive(session, now);
  const left = session ? remainingMs(session, now) : 0;

  return (
    <SettingsScreen
      backLabel={tr('Settings')}
      title={tr('Focus')}
      subtitle={tr('Protect the hours that matter. Calls and messages always come through.')}
    >
      {running && session ? (
        <GlassCard style={styles.hero}>
          <ProgressRing
            size={140}
            stroke={12}
            progress={1 - left / (session.endsAt - session.startedAt)}
            id="deep"
          >
            <Text style={[t.numeric, { color: c.textPrimary }]}>
              {formatDuration(Math.round(left / 60_000))}
            </Text>
            <Text style={[t.caption, { color: c.textMuted }]}>{tr('left')}</Text>
          </ProgressRing>
          <Text style={[t.heading, { color: c.textPrimary }]}>{session.label}</Text>
          {session.unbreakable ? (
            <Chip label={tr('Unbreakable · you chose this')} tone="tint" />
          ) : (
            <PrimaryButton label={tr('End the session')} onPress={() => void stop()} />
          )}
        </GlassCard>
      ) : (
        <GlassCard style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>{tr('Start a session now')}</Text>
          <DurationSlider
            label={tr('Session length')}
            value={minutes}
            stops={FOCUS_STOPS}
            ticks={[30, 60, 120, 240]}
            size={36}
            {...(entitled ? {} : { maxAllowed: FREE_LIMITS.focusMinutes, onLocked: () => requirePremium('focus') })}
            onChange={setMinutes}
          />
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('Unbreakable')}</Text>
              <Text style={[t.caption, { color: c.textMuted }]}>
                {tr('A hard block instead of a pause. You cannot end it early.')}
              </Text>
            </View>
            <Toggle
              value={unbreakable}
              onChange={(v) => (!v || requirePremium('strict') ? setUnbreakable(v) : undefined)}
              label={tr('Unbreakable')}
            />
          </View>
          <PrimaryButton label={tr('Start {minutes} minutes', { minutes })} onPress={() => void start()} />
        </GlassCard>
      )}

      {schedules.length > 0 ? (
        <GlassCard padded={false}>
          {schedules.map((s, i) => (
            <View
              key={s.id}
              style={[styles.row, styles.scheduleRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}
            >
              <View style={styles.rowText}>
                <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{s.label}</Text>
                <Text style={[t.caption, { color: c.textMuted }]}>
                  {s.unbreakable
                    ? tr('{from}–{to} · unbreakable', { from: `${String(s.fromHour).padStart(2, '0')}:00`, to: `${String(s.toHour).padStart(2, '0')}:00` })
                    : `${String(s.fromHour).padStart(2, '0')}:00–${String(s.toHour).padStart(2, '0')}:00`}
                </Text>
              </View>
              <Toggle value={s.enabled} onChange={() => void toggleSchedule(s)} label={s.label} />
            </View>
          ))}
        </GlassCard>
      ) : (
        <Text style={[t.caption, { color: c.textMuted }]}>
          {tr('No schedules yet. Start with a session now; recurring windows (study mornings, sleep) come from the same screen once you have one.')}
        </Text>
      )}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.md },
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  scheduleRow: { paddingHorizontal: space.base, paddingVertical: space.md, minHeight: 60 },
  rowText: { flex: 1, gap: 2 },
});
