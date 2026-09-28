import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatDuration } from '@/lib/format';
import type { TodaySummary } from '@/lib/todaySummary';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import Icon from './Icon';

/**
 * Today's numbers: the time in the chosen apps told as everyday things (a
 * film, a walk, pages of a book), two counters (opened, let go), this week's
 * time won back and the goal as one sentence. The figures come from
 * src/lib/todaySummary.ts.
 */
export default function TodayNumbers({ summary }: { summary: TodaySummary }) {
  const { c, t } = useTheme();

  return (
    <View style={styles.wrap}>
      <View style={{ gap: 2 }}>
        <Text accessibilityRole="header" style={[t.label, { color: c.textSecondary }]}>
          {summary.scope === 'phone' ? tr('Today on your phone') : tr('Today in your apps')}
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

      <View style={styles.counters}>
        <Counter value={summary.opens} label={tr('times opened today')} color={c.textPrimary} />
        <Counter value={summary.letGo} label={tr('times you let it go')} color={c.accent} />
      </View>

      {summary.wonBack ? (
        <View style={[styles.note, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
          <Icon name="check" size={18} color={c.accent} />
          <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>{summary.wonBack}</Text>
        </View>
      ) : null}

      {summary.goal ? (
        <View accessible style={{ gap: 2 }}>
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{summary.goal.text}</Text>
          <Text style={[t.body, { fontSize: 15, fontWeight: '600', color: summary.goal.over ? c.amber : c.textPrimary }]}>
            {summary.goal.today}
          </Text>
        </View>
      ) : null}
    </View>
  );

  function Counter({ value, label, color }: { value: number; label: string; color: string }) {
    return (
      <View accessible accessibilityLabel={`${value} ${label}`} style={[styles.counter, { borderColor: c.glassBorder }]}>
        <Text style={[t.numeric, { fontSize: 28, lineHeight: 32, color }]}>{`${value}×`}</Text>
        <Text style={[t.caption, { fontSize: 13, lineHeight: 17, color: c.textSecondary }]}>{label}</Text>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: { gap: space.lg },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  things: { gap: space.md },
  thing: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  thingIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  counters: { flexDirection: 'row', gap: space.sm },
  counter: { flex: 1, borderWidth: 1, borderRadius: 16, padding: space.md, gap: 2 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, borderWidth: 1, borderRadius: 16, padding: space.md },
});
