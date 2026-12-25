import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { FEATURES } from '@/config/features';
import { listDoomscroll } from '@/db/repositories';
import { summarizeWeek, type DoomscrollWeek } from '@/lib/doomscroll';
import { bandLabel } from '@/lib/week';
import { keyStart } from '@/lib/weekStory';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';
import GlassCard from './GlassCard';
import Icon from './Icon';

/**
 * Insights: this week's doomscrolling. How many long, unbroken stretches
 * reached the limit, the longest and when they happen. All from this phone, over the days from `from` to `to`: the
 * week in the title of the screen.
 */
export default function DoomscrollCard({ from, to }: { from: string; to: string }) {
  const { c, t } = useTheme();
  const on = useSettings((s) => s.isModuleOn('doomscroll'));
  const [week, setWeek] = useState<DoomscrollWeek | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!FEATURES.doomscroll) return;
      void listDoomscroll(keyStart(from))
        .then((rows) => setWeek(summarizeWeek(rows.filter((r) => r.dayKey <= to))))
        .catch(() => setWeek(null));
    }, [from, to]),
  );

  if (!FEATURES.doomscroll) return null;

  const eveningPeak = week?.peak === 'evening' || week?.peak === 'late';

  return (
    <GlassCard style={styles.card}>
      <View style={styles.head}>
        <Icon name="wave" size={20} color={c.accent} />
        <Text style={[t.label, { color: c.accent }]}>{tr('Scroll limit')}</Text>
      </View>

      {!on ? (
        <>
          <Text style={[t.body, { fontSize: 15, color: c.textPrimary }]}>
            {tr('Off. Switch it on to get a pause in the middle of a long scroll, and see your pattern here.')}
          </Text>
          <Link label={tr('Switch it on')} onPress={() => router.push('/settings/doomscroll')} />
        </>
      ) : !week || week.count === 0 ? (
        <Text style={[t.body, { fontSize: 15, color: c.textPrimary }]}>
          {tr('No long scrolls this week. When one reaches your limit, it shows up here.')}
        </Text>
      ) : (
        <>
          <Text style={[t.numeric, { color: c.textPrimary }]}>
            {trCount(week.count, '{n} long scroll', '{n} long scrolls')}
          </Text>
          <View style={styles.lines}>
            <Line text={tr('Longest: {minutes} minutes without a break', { minutes: week.longestMin })} />
            {week.stopped > 0 ? (
              <Line text={trCount(week.stopped, 'You stopped at the pause {n} time', 'You stopped at the pause {n} times')} />
            ) : null}
            {week.peak ? <Line text={tr('Most often: {band}', { band: bandLabel(week.peak).toLowerCase() })} /> : null}
          </View>
          {eveningPeak ? (
            <Link
              label={tr('Add a Bedtime block')}
              onPress={() => router.push({ pathname: '/settings/block-editor', params: { template: 'sleep' } })}
            />
          ) : (
            <Link label={tr('Your Scroll limit')} onPress={() => router.push('/settings/doomscroll')} />
          )}
        </>
      )}
    </GlassCard>
  );

  function Line({ text }: { text: string }) {
    return (
      <View style={styles.line}>
        <View style={[styles.dot, { backgroundColor: c.accent }]} />
        <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{text}</Text>
      </View>
    );
  }

  function Link({ label, onPress }: { label: string; onPress: () => void }) {
    return (
      <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}>
        <Text style={[t.button, { color: c.link }]}>{label}</Text>
        <Icon name="chev" size={16} color={c.link} />
      </Pressable>
    );
  }
}

const styles = StyleSheet.create({
  card: { gap: space.sm, borderRadius: 24 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  lines: { gap: 6 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  link: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4 },
});
