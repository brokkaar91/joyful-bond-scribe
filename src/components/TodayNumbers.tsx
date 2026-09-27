import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatDuration } from '@/lib/format';
import type { TodaySummary } from '@/lib/todaySummary';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import AppIcon from './AppIcon';

/**
 * Today's numbers without anything to decode: three bars on one scale (today
 * so far, yesterday, before ScreenLimit), the daily limit in minutes left, the
 * apps the time went to, and one sentence about the pauses. The figures come
 * from src/lib/todaySummary.ts.
 */
export default function TodayNumbers({
  summary,
  labelFor,
}: {
  summary: TodaySummary;
  labelFor: (packageName: string) => string;
}) {
  const { c, t } = useTheme();
  const toneColor = { ok: c.accent, warning: c.amber, over: c.amber } as const;

  return (
    <View style={styles.wrap}>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={[t.label, { color: c.textSecondary }]}>
          {tr('Time in your chosen apps')}
        </Text>
        {summary.bars.map((bar) => {
          const isToday = bar.id === 'today';
          return (
            <View
              key={bar.id}
              accessible
              accessibilityLabel={tr('{label}: {value}', { label: bar.label, value: formatDuration(bar.minutes) })}
              style={styles.barRow}
            >
              <View style={styles.barHead}>
                <Text style={[t.body, { fontSize: 15, color: isToday ? c.textPrimary : c.textSecondary }]}>{bar.label}</Text>
                <Text style={[t.stat, { fontSize: isToday ? 20 : 16, color: isToday ? c.textPrimary : c.textSecondary }]}>
                  {formatDuration(bar.minutes)}
                </Text>
              </View>
              <View style={[styles.track, { backgroundColor: c.track }]}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${Math.max(bar.minutes > 0 ? 3 : 0, bar.share * 100)}%`,
                      backgroundColor: isToday ? c.accent : c.textMuted,
                      opacity: isToday ? 1 : 0.55,
                    },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </View>

      {summary.limit ? (
        <View style={[styles.limit, { borderColor: c.hairline }]} accessible accessibilityLabel={summary.limit.text}>
          <View style={[styles.dot, { backgroundColor: toneColor[summary.limit.tone] }]} />
          <Text style={[t.body, { flex: 1, fontSize: 15, color: c.textPrimary }]}>{summary.limit.text}</Text>
        </View>
      ) : null}

      {summary.topApps.length > 0 ? (
        <View style={styles.section}>
          <Text accessibilityRole="header" style={[t.label, { color: c.textSecondary }]}>
            {tr('Where today’s time went')}
          </Text>
          {summary.topApps.map((app) => {
            const label = labelFor(app.packageName);
            return (
              <View
                key={app.packageName}
                accessible
                accessibilityLabel={tr('{label}: {value}', { label, value: formatDuration(app.minutes) })}
                style={styles.appRow}
              >
                <AppIcon packageName={app.packageName} label={label} size={28} />
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.barHead}>
                    <Text numberOfLines={1} style={[t.body, { flex: 1, fontSize: 15, color: c.textPrimary }]}>
                      {label}
                    </Text>
                    <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>{formatDuration(app.minutes)}</Text>
                  </View>
                  <View style={[styles.thinTrack, { backgroundColor: c.track }]}>
                    <View style={[styles.fill, { width: `${app.share * 100}%`, backgroundColor: c.violet }]} />
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>{summary.pauses}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.lg },
  section: { gap: space.md },
  barRow: { gap: 6 },
  barHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  track: { height: 10, borderRadius: 5, overflow: 'hidden' },
  thinTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },
  limit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  appRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
