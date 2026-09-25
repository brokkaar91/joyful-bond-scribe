import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { WAKING_HOURS_PER_DAY } from '@/config/constants';
import { formatYears, wakingDaysPerYear, yearsLost } from '@/lib/years';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';
import GlassCard from './GlassCard';

/**
 * "By the time you're 80": the years of waking life this daily screen time
 * adds up to (CLAUDE.md, key formulas), counting up once, with the share of
 * each waking day filling a bar. With "Remove animations" on, it is shown
 * at once.
 */
export default function LifeProjection({ dailyMinutes, age }: { dailyMinutes: number; age: number }) {
  const { c, t, reducedMotion } = useTheme();
  const years = yearsLost(dailyMinutes / 60, age);
  const share = Math.min(1, dailyMinutes / 60 / WAKING_HOURS_PER_DAY);

  const progress = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const [shown, setShown] = useState(reducedMotion ? years : 0);

  useEffect(() => {
    if (reducedMotion) {
      progress.setValue(1);
      setShown(years);
      return;
    }
    progress.setValue(0);
    const id = progress.addListener(({ value }) => setShown(years * value));
    const run = Animated.timing(progress, {
      toValue: 1,
      duration: 1800,
      delay: 250,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    run.start();
    return () => {
      run.stop();
      progress.removeListener(id);
    };
  }, [years, reducedMotion, progress]);

  const width = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${Math.max(2, share * 100)}%`] });

  return (
    <GlassCard
      style={styles.card}
      accessible
      accessibilityLabel={tr('{years} years of your waking life on your phone by the time you are 80, if nothing changes.', {
        years: formatYears(years),
      })}
    >
      <Text style={[t.label, { color: c.textSecondary }]}>{tr('By the time you’re 80')}</Text>
      <Text style={[t.display, { fontSize: 48, lineHeight: 52, color: c.accent, fontVariant: ['tabular-nums'] }]}>
        {tr('{years} years', { years: formatYears(shown) })}
      </Text>
      <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>
        {tr('of your waking life on your phone, if nothing changes. That is {days} waking days every year.', {
          days: wakingDaysPerYear(dailyMinutes),
        })}
      </Text>
      <View style={styles.barWrap}>
        <View style={[styles.track, { backgroundColor: c.track }]}>
          <Animated.View style={[styles.fill, { width, backgroundColor: c.accent }]} />
        </View>
        <View style={styles.ends}>
          <Text style={[t.caption, { color: c.textMuted }]}>{tr('Your waking day')}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {tr('{percent}% on your phone', { percent: Math.round(share * 100) })}
          </Text>
        </View>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, borderRadius: 24 },
  barWrap: { gap: 6, marginTop: space.xs },
  track: { height: 12, borderRadius: 6, overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
});
