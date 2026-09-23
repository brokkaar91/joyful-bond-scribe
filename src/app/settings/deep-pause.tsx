import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  Chip,
  GlassCard,
  PrimaryButton,
  ProgressRing,
  SelectPill,
  SettingsScreen,
  Toggle,
} from '@/components';
import { getDb } from '@/db';
import {
  DEEP_PAUSE_DURATIONS_MIN,
  isSessionActive,
  remainingMs,
  startSession,
  type DeepPauseSchedule,
  type DeepPauseSession,
} from '@/lib/deepPause';
import { formatDuration } from '@/lib/format';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';

/** F3 — Deep Pause: start one now, or schedule the hours that matter. */
export default function DeepPauseSettings() {
  const { c, t } = useTheme();
  const usage = useUsage();
  const [minutes, setMinutes] = useState(50);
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
    const db = getDb();
    const rows = await db.getAllAsync<{
      id: string;
      label: string;
      days: string;
      from_hour: number;
      to_hour: number;
      packages: string;
      unbreakable: number;
      enabled: number;
    }>('SELECT * FROM deep_pause_schedules');
    setSchedules(
      rows.map((r) => ({
        id: r.id,
        label: r.label,
        days: JSON.parse(r.days) as number[],
        fromHour: r.from_hour,
        toHour: r.to_hour,
        packages: JSON.parse(r.packages) as string[],
        unbreakable: r.unbreakable === 1,
        enabled: r.enabled === 1,
      })),
    );

    const active = await db.getFirstAsync<{
      id: string;
      label: string;
      started_at: number;
      ends_at: number;
      packages: string;
      unbreakable: number;
    }>('SELECT * FROM deep_pause_sessions WHERE ends_at > ? ORDER BY ends_at DESC LIMIT 1', [
      Date.now(),
    ]);
    setSession(
      active
        ? {
            id: active.id,
            label: active.label,
            startedAt: active.started_at,
            endsAt: active.ends_at,
            packages: JSON.parse(active.packages) as string[],
            unbreakable: active.unbreakable === 1,
          }
        : null,
    );
  }

  async function start() {
    const packages = usage.apps.filter((a) => a.selected).map((a) => a.package);
    const next = startSession({
      label: `${minutes}-minute session`,
      minutes,
      packages,
      unbreakable,
      now: new Date(),
    });
    await getDb().runAsync(
      `INSERT INTO deep_pause_sessions (id, label, started_at, ends_at, packages, unbreakable)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        next.id,
        next.label,
        next.startedAt,
        next.endsAt,
        JSON.stringify(next.packages),
        next.unbreakable ? 1 : 0,
      ],
    );
    await PauseLoopNative.scheduleDeepPause(
      next.id,
      new Date(next.startedAt),
      new Date(next.endsAt),
    );
    setSession(next);
  }

  async function stop() {
    if (!session) return;
    // An unbreakable session is not cancellable — that is what the user asked for.
    if (session.unbreakable) return;
    await getDb().runAsync('DELETE FROM deep_pause_sessions WHERE id = ?', [session.id]);
    await PauseLoopNative.cancelDeepPause(session.id);
    setSession(null);
  }

  async function toggleSchedule(schedule: DeepPauseSchedule) {
    await getDb().runAsync('UPDATE deep_pause_schedules SET enabled = ? WHERE id = ?', [
      schedule.enabled ? 0 : 1,
      schedule.id,
    ]);
    await loadState();
  }

  const running = isSessionActive(session, now);
  const left = session ? remainingMs(session, now) : 0;

  return (
    <SettingsScreen
      backLabel="Settings"
      title="Deep Pause"
      subtitle="Protect the hours that matter. Calls and messages always come through."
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
            <Text style={[t.caption, { color: c.textMuted }]}>left</Text>
          </ProgressRing>
          <Text style={[t.heading, { color: c.textPrimary }]}>{session.label}</Text>
          {session.unbreakable ? (
            <Chip label="Unbreakable · you chose this" tone="tint" />
          ) : (
            <PrimaryButton label="End the session" onPress={() => void stop()} />
          )}
        </GlassCard>
      ) : (
        <GlassCard style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>Start a session now</Text>
          <View style={styles.pills}>
            {DEEP_PAUSE_DURATIONS_MIN.map((m) => (
              <SelectPill
                key={m}
                label={`${m} min`}
                selected={minutes === m}
                onPress={() => setMinutes(m)}
              />
            ))}
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>Unbreakable</Text>
              <Text style={[t.caption, { color: c.textMuted }]}>
                A hard block instead of a pause. You cannot end it early.
              </Text>
            </View>
            <Toggle value={unbreakable} onChange={setUnbreakable} label="Unbreakable" />
          </View>
          <PrimaryButton label={`Start ${minutes} minutes`} onPress={() => void start()} />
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
                  {String(s.fromHour).padStart(2, '0')}:00–{String(s.toHour).padStart(2, '0')}:00
                  {s.unbreakable ? ' · unbreakable' : ''}
                </Text>
              </View>
              <Toggle value={s.enabled} onChange={() => void toggleSchedule(s)} label={s.label} />
            </View>
          ))}
        </GlassCard>
      ) : (
        <Text style={[t.caption, { color: c.textMuted }]}>
          No schedules yet. Start with a session now; recurring windows (study mornings, sleep) come
          from the same screen once you have one.
        </Text>
      )}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.md },
  card: { gap: space.md },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  scheduleRow: { paddingHorizontal: space.base, paddingVertical: space.md, minHeight: 60 },
  rowText: { flex: 1, gap: 2 },
});
