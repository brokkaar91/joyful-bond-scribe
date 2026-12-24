import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { formatDuration, sizeToFit } from '@/lib/format';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import GlassCard from './GlassCard';
import { useMotionOn } from './Motion';

/**
 * The time lost and the times opened, on the pause (Geoff, 2026-10-12/13): two
 * big numbers that count up, small enough that the whole pause fits on one
 * screen. With "Remove animations" on, they show at once.
 */

const COUNT_MS = 1200;
const PEACH = '#FFB89F';
const LILAC = '#C9B4FF';

export default function TodayCard({ appLabel, minutes, opens }: { appLabel: string; minutes: number; opens: number }) {
  const { c, t } = useTheme();
  const motion = useMotionOn();
  const shownMinutes = useCountUp(minutes, motion);
  const shownOpens = useCountUp(opens, motion);
  // Sized for where the count ends, so it stays on one line ("1 h 12 min" in German) and never jumps.
  const { width } = useWindowDimensions();
  const size = { fontSize: sizeToFit(formatDuration(minutes), 38, (width - 80) / 2 - 16) };

  return (
    <GlassCard style={styles.card}>
      <View
        accessible
        accessibilityLabel={tr('Today on {app}: {time}, opened {n} times.', { app: appLabel, time: formatDuration(minutes), n: opens })}
        style={styles.nums}
      >
        <View style={styles.num}>
          <View style={styles.big}>
            <Text numberOfLines={1} style={[t.display, styles.bigText, size, { color: PEACH }]}>
              {shownMinutes < 60 ? String(shownMinutes) : formatDuration(shownMinutes)}
            </Text>
            {shownMinutes < 60 ? <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('min')}</Text> : null}
          </View>
          <Text style={[t.caption, { color: c.textSecondary }]}>{tr('on {app} today', { app: appLabel })}</Text>
        </View>
        <View style={[styles.num, styles.numRight, { borderLeftColor: c.glassBorder }]}>
          <Text numberOfLines={1} style={[t.display, styles.bigText, size, { color: LILAC }]}>{`${shownOpens}×`}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {opens > 1 ? tr('opened today') : tr('the first time today')}
          </Text>
        </View>
      </View>
    </GlassCard>
  );
}

/** Counts from 0 to `target`, easing out; the target at once without motion. */
function useCountUp(target: number, motion: boolean): number {
  const [value, setValue] = useState(motion ? 0 : target);
  useEffect(() => {
    if (!motion) {
      setValue(target);
      return;
    }
    const started = Date.now();
    const id = setInterval(() => {
      const p = Math.min(1, (Date.now() - started) / COUNT_MS);
      setValue(Math.round(target * (1 - (1 - p) ** 3)));
      if (p >= 1) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [target, motion]);
  return value;
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, paddingVertical: space.md, paddingHorizontal: space.base },
  // From the top: a label that wraps ("op Instagram / vandaag") must not push its number up.
  nums: { flexDirection: 'row', alignItems: 'stretch' },
  num: { flex: 1 },
  numRight: { borderLeftWidth: 1, paddingLeft: space.base },
  big: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  bigText: { lineHeight: 44 },
});
