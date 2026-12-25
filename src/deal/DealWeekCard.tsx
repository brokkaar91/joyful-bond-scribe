import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppIcon, GlassCard } from '@/components';
import { tr, trCount } from '@/i18n';
import { turnsOver } from '@/lib/deal';
import { useDeal } from '@/store/deal';
import { space, useTheme } from '@/theme';

import { useDeals } from './useDeals';
import { WORD_COLOR } from './words';

/** Insights: how often each app was used against what was agreed, over the days this screen is about. */
export default function DealWeekCard({ days }: { days: string[] }) {
  const { c, t } = useTheme();
  const { deals } = useDeals();
  const log = useDeal((s) => s.log);
  const rows = deals.map((d) => ({ ...d, week: turnsOver(log, d.pkg, d.saved, days) })).filter((d) => d.week.days > 0);
  if (rows.length === 0) return null;
  const saved = rows.reduce((sum, d) => sum + (d.week.agreed === null ? 0 : Math.max(0, d.week.agreed - d.week.used)), 0);
  return (
    <GlassCard style={styles.card}>
      <View style={{ gap: 2 }}>
        <Text accessibilityRole="header" style={[t.heading, { color: c.textPrimary }]}>{trCount(rows.length, 'Your agreement this week', 'Your agreements this week')}</Text>
        {saved > 0 ? <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{trCount(saved, 'You had {n} time left that you didn’t use.', 'You had {n} times left that you didn’t use.')}</Text> : null}
      </View>
      {rows.map(({ pkg, label, week }) => {
        const text = week.agreed === null ? trCount(week.used, '{n} time', '{n} times') : tr('{used} of {agreed} times', { used: week.used, agreed: week.agreed });
        return (
          <View key={pkg} style={styles.row} accessible accessibilityLabel={`${label}: ${text}`}>
            <AppIcon packageName={pkg} label={label} size={32} />
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.head}>
                <Text numberOfLines={1} style={[t.bodyMedium, { flex: 1, fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>{label}</Text>
                <Text style={[t.bodyMedium, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>{text}</Text>
              </View>
              {week.agreed ? (
                <View style={[styles.track, { backgroundColor: c.track }]}>
                  <View style={{ height: '100%', borderRadius: 4, width: `${Math.min(100, (week.used / week.agreed) * 100)}%`, backgroundColor: WORD_COLOR.times }} />
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  track: { height: 7, borderRadius: 4, overflow: 'hidden' },
});
