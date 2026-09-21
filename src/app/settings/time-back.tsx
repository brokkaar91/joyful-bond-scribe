import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard, Segmented, SettingsScreen } from '@/components';
import { getDb } from '@/db';
import { usageForLastDays } from '@/db/repositories';
import { formatDuration } from '@/lib/format';
import { formatYears, yearsWonBack } from '@/lib/years';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';

type Period = 'week' | 'month' | 'all';

/**
 * A6 — Time back.
 *
 * "Time back" is the difference between the user's first week on record and now.
 * If there is no baseline week yet we say that, rather than inventing one: a
 * number the user cannot trust is worse than no number.
 */
export default function TimeBack() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const [period, setPeriod] = useState<Period>('week');
  const [baselineDaily, setBaselineDaily] = useState<number | null>(null);
  const [currentDaily, setCurrentDaily] = useState(0);
  const [days, setDays] = useState(0);

  useEffect(() => {
    void (async () => {
      const db = getDb();
      const first = await db.getFirstAsync<{ first: string | null; days: number }>(
        'SELECT MIN(day_key) AS first, COUNT(DISTINCT day_key) AS days FROM usage_events',
      );
      setDays(first?.days ?? 0);

      if (first?.first && (first.days ?? 0) >= 7) {
        const row = await db.getFirstAsync<{ ms: number; n: number }>(
          `SELECT SUM(COALESCE(end, start) - start) AS ms, COUNT(DISTINCT day_key) AS n
             FROM usage_events WHERE day_key >= ? AND day_key < date(?, '+7 days')`,
          [first.first, first.first],
        );
        if (row && row.n > 0) setBaselineDaily(Math.round(row.ms / 60_000 / row.n));
      }
    })();
  }, []);

  useEffect(() => {
    void (async () => {
      const window = period === 'week' ? 7 : period === 'month' ? 30 : 365;
      const rows = await usageForLastDays(window);
      const withData = rows.filter((r) => r.total > 0);
      setCurrentDaily(
        withData.length === 0
          ? 0
          : Math.round(withData.reduce((a, r) => a + r.total, 0) / withData.length),
      );
    })();
  }, [period]);

  const savedPerDay = baselineDaily === null ? 0 : Math.max(0, baselineDaily - currentDaily);
  const periodDays = period === 'week' ? 7 : period === 'month' ? 30 : days;
  const totalSaved = savedPerDay * periodDays;
  const years = yearsWonBack(savedPerDay / 60, settings.age);

  return (
    <SettingsScreen
      backLabel="Today"
      title="Time back"
      subtitle="Compared with your first week on this phone."
    >
      <Segmented
        options={[
          { value: 'week' as Period, label: 'Week' },
          { value: 'month' as Period, label: 'Month' },
          { value: 'all' as Period, label: 'Since start' },
        ]}
        value={period}
        onChange={setPeriod}
      />

      {baselineDaily === null ? (
        <GlassCard style={styles.card}>
          <Text style={[t.heading, { color: c.textPrimary }]}>No baseline yet</Text>
          <Text style={[t.body, { color: c.textSecondary }]}>
            We compare against your first full week. {days} {days === 1 ? 'day' : 'days'} measured so
            far — after seven, this page fills in with your own numbers.
          </Text>
        </GlassCard>
      ) : (
        <>
          <GlassCard style={styles.hero}>
            <Text style={[t.display, { color: c.textPrimary }]}>{formatDuration(totalSaved)}</Text>
            <Text style={[t.body, { color: c.textSecondary }]}>
              {savedPerDay > 0
                ? `about ${savedPerDay} minutes back, every day`
                : 'level with your first week — that is still a win over drifting up'}
            </Text>
          </GlassCard>

          {savedPerDay > 0 ? (
            <GlassCard style={styles.card}>
              <Text style={[t.label, { color: c.textMuted }]}>At this pace</Text>
              <Text style={[t.display, { color: c.textPrimary }]}>{formatYears(years)} years</Text>
              <Text style={[t.caption, { color: c.textSecondary }]}>
                of waking life back by age 80
              </Text>
            </GlassCard>
          ) : null}

          <GlassCard style={styles.card}>
            <Text style={[t.label, { color: c.textMuted }]}>Before and now</Text>
            <View style={styles.row}>
              <Text style={[t.bodyMedium, { color: c.textSecondary }]}>Your first week</Text>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>
                {formatDuration(baselineDaily)} a day
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={[t.bodyMedium, { color: c.textSecondary }]}>Now</Text>
              <Text style={[t.bodyMedium, { color: c.accentViolet }]}>
                {formatDuration(currentDaily)} a day
              </Text>
            </View>
          </GlassCard>
        </>
      )}

      <Text style={[t.caption, { color: c.textMuted }]}>
        Projection assumes today&apos;s pace, 16 waking hours a day and your age range. Based on your
        phone&apos;s own usage data, and never sent anywhere.
      </Text>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: space.xs },
  card: { gap: space.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
