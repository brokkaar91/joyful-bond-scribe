import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatDuration } from '@/lib/format';
import type { TodaySummary } from '@/lib/todaySummary';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import Icon from './Icon';

/**
 * Today's time in the chosen apps, told as everyday things the same time could
 * have been (a film, a walk, pages of a book), then the daily limit as a meter
 * and one sentence about the pauses. The figures come from
 * src/lib/todaySummary.ts.
 */
export default function TodayNumbers({ summary }: { summary: TodaySummary }) {
  const { c, t } = useTheme();
  const meterColor = summary.limit?.tone === 'ok' ? c.accent : c.amber;

  return (
    <View style={styles.wrap}>
      <View style={{ gap: 2 }}>
        <Text accessibilityRole="header" style={[t.label, { color: c.textSecondary }]}>
          {tr('Today in your apps')}
        </Text>
        <View
          accessible
          accessibilityLabel={tr('{time} so far today', { time: formatDuration(summary.minutes) })}
          style={styles.bigRow}
        >
          <Text style={[t.numeric, { fontSize: 44, lineHeight: 50, color: c.textPrimary }]}>
            {formatDuration(summary.minutes)}
          </Text>
          <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>{tr('so far')}</Text>
        </View>
      </View>

      {summary.things.length > 0 ? (
        <View style={styles.things}>
          <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>{tr('That is about as long as:')}</Text>
          {summary.things.map((thing) => (
            <View key={thing.icon} accessible accessibilityLabel={`${thing.title}, ${thing.detail}`} style={styles.thing}>
              <View style={[styles.thingIcon, { backgroundColor: c.violetTint }]}>
                <Icon name={thing.icon} size={22} color={c.violetText} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={[t.heading, { fontSize: 17, color: c.textPrimary }]}>{thing.title}</Text>
                <Text style={[t.caption, { fontSize: 14, color: c.textSecondary }]}>{thing.detail}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>{tr('Hardly any time in your apps yet today.')}</Text>
      )}

      {summary.limit ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={summary.limit.text}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(summary.limit.used * 100) }}
          style={styles.meter}
        >
          <View style={[styles.track, { backgroundColor: c.track }]}>
            <View
              style={[
                styles.fill,
                { width: `${Math.max(summary.limit.used > 0 ? 3 : 0, summary.limit.used * 100)}%`, backgroundColor: meterColor },
              ]}
            />
          </View>
          <Text style={[t.body, { fontSize: 15, color: summary.limit.tone === 'ok' ? c.textPrimary : c.amber }]}>
            {summary.limit.text}
          </Text>
        </View>
      ) : null}

      <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>{summary.pauses}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.lg },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  things: { gap: space.md },
  thing: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  thingIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  meter: { gap: space.sm },
  track: { height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },
});
