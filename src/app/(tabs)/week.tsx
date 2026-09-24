import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Chip,
  GlassCard,
  PrimaryButton,
  ScreenBackground,
  TAB_BAR_HEIGHT,
  UsageAccessNotice,
  useNeedsUsageAccess,
} from '@/components';
import { NEEDS } from '@/data/goals';
import { getDb } from '@/db';
import { needCounts } from '@/db/repositories';
import { formatDelta, formatMinutes } from '@/lib/format';
import { lastDays, startOfWeek } from '@/lib/day';
import {
  BAND_LABELS,
  BANDS,
  buildHeatmap,
  busiestBand,
  dayInitials,
  formatWeekRange,
} from '@/lib/week';
import { averageDaily, sumPackages } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { useUsage } from '@/store/usage';
import { radius, space, useTheme } from '@/theme';

/** A2 — Week: the KPI hero, the 7×4 trigger map, per-app bars and the needs. */
export default function Week() {
  const needsUsage = useNeedsUsageAccess();
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const usage = useUsage();

  const [heat, setHeat] = useState(buildHeatmap([]));
  const [needs, setNeeds] = useState<Record<string, number>>({});
  /** Chosen-apps daily average: last 7 full days, and the 7 before that. */
  const [dailyAvg, setDailyAvg] = useState<{ current: number; previous: number } | null>(null);

  useFocusEffect(
    React.useCallback(() => {
      void usage.refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  useEffect(() => {
    void (async () => {
      const days = lastDays(7);
      const first = days[0];
      if (!first) return;

      const rows = await getDb().getAllAsync<{ ts: number }>(
        'SELECT ts FROM pauses WHERE day_key >= ?',
        [first.key],
      );
      setHeat(buildHeatmap(rows));
      setNeeds(await needCounts(first.key));

      // Compare like with like: daily averages over two full weeks from
      // Android's log, not a half-finished week against a full one.
      const fourteen = await systemUsage.completeDays(14);
      const chosenNow = new Set(
        useUsage.getState().apps.filter((a) => a.selected).map((a) => a.package),
      );
      setDailyAvg({
        current: averageDaily(fourteen.slice(7), chosenNow).minutes,
        previous: averageDaily(fourteen.slice(0, 7), chosenNow).minutes,
      });
    })();
  }, []);

  // "In your chosen apps" — so count only the chosen apps, not the whole phone.
  const chosen = new Set(usage.apps.filter((a) => a.selected).map((a) => a.package));
  const weekTotal = usage.week.reduce((a, d) => a + sumPackages(d, chosen), 0);
  const perApp = aggregatePerApp(usage.week);
  const maxApp = Math.max(1, ...perApp.map((a) => a.minutes));
  const busiest = busiestBand(heat.cells);
  const initials = dayInitials(heat.days);
  const totalNeeds = Object.values(needs).reduce((a, b) => a + b, 0);

  if (needsUsage) {
    return (
      <ScreenBackground>
        <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg }]}>
          <Text style={[t.title, { color: c.textPrimary }]}>Your week</Text>
          <UsageAccessNotice what="your week" />
        </ScrollView>
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.xl },
        ]}
      >
        <Text style={[t.caption, { color: c.textMuted }]}>
          {formatWeekRange(startOfWeek(new Date()))}
        </Text>
        <Text style={[t.title, { color: c.textPrimary }]}>Your week</Text>

        <GlassCard style={styles.hero}>
          <Text style={[t.display, { color: c.textPrimary }]}>{formatMinutes(weekTotal)}</Text>
          <Text style={[t.body, { color: c.textSecondary }]}>
            in your chosen apps over the last 7 days
            {dailyAvg && dailyAvg.previous > 0
              ? ` · ${formatDelta(dailyAvg.current, dailyAvg.previous)} a day vs the week before`
              : ''}
          </Text>
        </GlassCard>

        <GlassCard style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>When you reach · trigger map</Text>
          <View style={styles.heatHeader}>
            <View style={styles.bandLabel} />
            {initials.map((d, i) => (
              <Text
                key={`${d}-${i}`}
                style={[t.caption, styles.heatCol, { color: c.textMuted }]}
              >
                {d}
              </Text>
            ))}
          </View>
          {BANDS.map((band) => (
            <View key={band} style={styles.heatRow}>
              <Text style={[t.caption, styles.bandLabel, { color: c.textMuted }]}>
                {BAND_LABELS[band]}
              </Text>
              {heat.days.map((day) => {
                const cell = heat.cells.find((x) => x.day === day && x.band === band);
                const intensity = heat.max === 0 ? 0 : (cell?.count ?? 0) / heat.max;
                return (
                  <View
                    key={`${day}-${band}`}
                    accessible
                    accessibilityLabel={`${BAND_LABELS[band]}, ${cell?.count ?? 0} reaches`}
                    style={[
                      styles.heatCell,
                      {
                        backgroundColor:
                          intensity === 0 ? c.track : `rgba(52,211,153,${0.18 + intensity * 0.72})`,
                      },
                    ]}
                  />
                );
              })}
            </View>
          ))}
          {busiest ? (
            <Text style={[t.caption, { color: c.textSecondary }]}>
              You reach mostly {BAND_LABELS[busiest.band].toLowerCase()}.
            </Text>
          ) : null}
        </GlassCard>

        {perApp.length > 0 ? (
          <GlassCard style={styles.card}>
            <Text style={[t.label, { color: c.textMuted }]}>Where your time went</Text>
            {perApp.map((a) => (
              <View key={a.package} style={styles.appRow}>
                <Text style={[t.bodyMedium, styles.appName, { color: c.textPrimary }]}>
                  {usage.apps.find((x) => x.package === a.package)?.label ?? a.package}
                </Text>
                <View style={[styles.bar, { backgroundColor: c.track }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        backgroundColor: c.gradientFrom,
                        width: `${Math.round((a.minutes / maxApp) * 100)}%`,
                      },
                    ]}
                  />
                </View>
                <Text style={[t.caption, { color: c.textSecondary }]}>
                  {formatMinutes(a.minutes)}
                </Text>
              </View>
            ))}
          </GlassCard>
        ) : null}

        <GlassCard style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>Pauses & let go</Text>
          <View style={styles.row}>
            <Text style={[t.bodyMedium, { color: c.textPrimary }]}>
              {usage.pauseStats.total} pauses today
            </Text>
            <Chip
              label={
                usage.pauseStats.total === 0
                  ? 'no pauses yet'
                  : `${Math.round((usage.pauseStats.letGo / usage.pauseStats.total) * 100)}% let go`
              }
              tone="tint"
            />
          </View>
        </GlassCard>

        {totalNeeds > 0 ? (
          <GlassCard style={styles.card}>
            <Text style={[t.label, { color: c.textMuted }]}>Why you reach</Text>
            {Object.entries(needs)
              .sort((a, b) => b[1] - a[1])
              .map(([need, count]) => (
                <View key={need} style={styles.row}>
                  <Text style={[t.bodyMedium, { color: c.textPrimary }]}>
                    {NEEDS.find((n) => n.key === need)?.label ?? need}
                  </Text>
                  <Text style={[t.caption, { color: c.textSecondary }]}>
                    {Math.round((count / totalNeeds) * 100)}%
                  </Text>
                </View>
              ))}
          </GlassCard>
        ) : null}

        <PrimaryButton
          label="Open your weekly report"
          onPress={() => router.push('/settings/weekly-report')}
        />
      </ScrollView>
    </ScreenBackground>
  );
}

function aggregatePerApp(
  week: { perPackage: Record<string, number> }[],
): { package: string; minutes: number }[] {
  const totals = new Map<string, number>();
  for (const day of week) {
    for (const [pkg, min] of Object.entries(day.perPackage)) {
      totals.set(pkg, (totals.get(pkg) ?? 0) + min);
    }
  }
  return [...totals.entries()]
    .map(([pkg, minutes]) => ({ package: pkg, minutes }))
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, 6);
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.base, gap: space.base },
  hero: { gap: space.xs },
  card: { gap: space.sm },
  heatHeader: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  heatRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  bandLabel: { width: 72 },
  heatCol: { flex: 1, textAlign: 'center' },
  heatCell: { flex: 1, height: 22, borderRadius: radius.sm / 2 },
  appRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  appName: { width: 84 },
  bar: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
