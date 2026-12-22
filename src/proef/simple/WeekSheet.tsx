import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Defs, Line, LinearGradient, Rect, Stop } from 'react-native-svg';

import { PrimaryButton } from '@/components';
import { tr } from '@/i18n';
import { weekdayShort } from '@/lib/format';
import { durationLabel } from '@/lib/slider';
import { fullDaysSince, type DayUsage } from '@/lib/usage';
import { formatWeekRange } from '@/lib/week';
import * as systemUsage from '@/services/usage';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';

import { Quiet } from '../ui/Rows';
import Sheet from '../ui/Sheet';
import type { Now } from '../useNow';

const HEIGHT = 120;
const dateOf = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1);
};

/** The week behind the sentence: seven days against how it was before. */
export default function WeekSheet({ now, onClose }: { now: Now; onClose: () => void }) {
  const { c, t } = useTheme();
  const startedAt = useSettings((s) => s.startedAt);
  const [days, setDays] = useState<DayUsage[]>([]);
  useEffect(() => {
    void systemUsage.completeDays(7).then(setDays).catch(() => undefined);
  }, []);

  const ours = new Set(fullDaysSince(days, startedAt).filter((d) => d.total > 0).map((d) => d.key));
  const bars = days.map((d) => ({ key: d.key, minutes: now.minutesOn(d), ours: ours.has(d.key) }));
  const max = Math.max(1, now.before, ...bars.map((b) => b.minutes));
  const mine = bars.filter((b) => b.ours);
  const under = mine.filter((b) => b.minutes < now.before).length;
  const total = now.back?.totalMinutes ?? 0;

  const first = days[0] && dateOf(days[0].key);

  const before = durationLabel(now.before);
  const text =
    now.before <= 0
      ? tr('ScreenLimit doesn’t know yet how it was before, so there is nothing to compare with.')
      : mine.length === 0
        ? tr('The dashed line is how it was: {time} a day. Your first full day with ScreenLimit is still to come.', { time: before })
        : under === mine.length
          ? tr('The dashed line is how it was: {time} a day. You stayed under it every day.', { time: before })
          : tr('The dashed line is how it was: {time} a day. You stayed under it on {n} of {days} days.', { time: before, n: under, days: mine.length });

  const line = HEIGHT * (1 - now.before / max);
  return (
    <Sheet
      title={mine.length > 0 && total > 0 ? tr('{time} back', { time: durationLabel(total) }) : tr('Your week')}
      {...(first ? { subtitle: formatWeekRange(first) } : {})}
      onClose={onClose}
    >
      <View accessible accessibilityLabel={bars.map((b) => `${weekdayShort(dateOf(b.key).getDay())} ${durationLabel(b.minutes)}`).join(', ')}>
        <View style={{ height: HEIGHT }}>
          <View style={styles.bars}>
            {bars.map((b) => (
              <View key={b.key} style={[styles.bar, { height: Math.max(4, (HEIGHT * b.minutes) / max) }]}>
                <Svg width="100%" height="100%">
                  <Defs>
                    <LinearGradient id="week-bar" x1="0" y1="0" x2="0.6" y2="1">
                      <Stop offset="0" stopColor={c.gradientFrom} />
                      <Stop offset="1" stopColor={c.gradientTo} />
                    </LinearGradient>
                  </Defs>
                  <Rect width="100%" height="100%" fill={b.ours ? 'url(#week-bar)' : 'rgba(255,255,255,0.16)'} />
                </Svg>
              </View>
            ))}
          </View>
          {now.before > 0 ? (
            <Svg width="100%" height={2} style={{ position: 'absolute', top: Math.max(0, line - 1) }}>
              <Line x1="0" y1="1" x2="100%" y2="1" stroke="rgba(243,246,255,0.7)" strokeWidth={2} strokeDasharray="5 5" />
            </Svg>
          ) : null}
        </View>
        <View style={styles.days}>
          {bars.map((b) => (
            <Text key={b.key} style={[t.body, styles.day, { color: c.textSecondary }]}>{weekdayShort(dateOf(b.key).getDay())}</Text>
          ))}
        </View>
      </View>
      <Text style={[t.body, { color: c.textPrimary }]}>{text}</Text>
      <PrimaryButton label={tr('Share your week')} onPress={() => router.push('/week-story')} />
      <Quiet label={tr('More numbers')} onPress={() => router.navigate('/week')} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 9, paddingHorizontal: 4 },
  bar: { flex: 1, borderRadius: 9, overflow: 'hidden' },
  days: { flexDirection: 'row', gap: 9, paddingHorizontal: 4, marginTop: 8 },
  day: { flex: 1, fontSize: 14, lineHeight: 18, textAlign: 'center' },
});
