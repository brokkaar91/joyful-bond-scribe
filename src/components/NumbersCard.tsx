import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { sizeToFit } from '@/lib/format';
import { space, useTheme } from '@/theme';

import GlassCard from './GlassCard';

/**
 * One or two big numbers with a word under each: the card on the pause screen
 * (./PauseLayout). Today's minutes and opens, the sleep that is left, or how
 * long a block still takes; always this card, in this place.
 */
export type BigNumber = {
  value: string;
  /** Small, right behind the number. */
  unit?: string;
  caption: string;
  /** The widest it gets while it counts up, so its size never jumps. */
  widest?: string;
};

const PEACH = '#FFB89F';
const LILAC = '#C9B4FF';

export default function NumbersCard({ first, second, label }: { first: BigNumber; second?: BigNumber; label: string }) {
  const { c, t } = useTheme();
  // One size for both, on one line, also for "1 Std. 12 Min.".
  const { width } = useWindowDimensions();
  const room = second ? (width - 80) / 2 - 16 : width - 96;
  const fontSize = Math.min(...[first, ...(second ? [second] : [])].map((n) => sizeToFit(n.widest ?? n.value, 38, room)));

  const number = (n: BigNumber, color: string) => (
    <>
      <View style={styles.big}>
        <Text numberOfLines={1} style={[t.display, { fontSize, lineHeight: 44, color }]}>
          {n.value}
        </Text>
        {n.unit ? <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{n.unit}</Text> : null}
      </View>
      <Text style={[t.caption, { color: c.textSecondary }]}>{n.caption}</Text>
    </>
  );

  return (
    <GlassCard style={styles.card}>
      <View accessible accessibilityLabel={label} style={styles.nums}>
        <View style={styles.num}>{number(first, PEACH)}</View>
        {second ? <View style={[styles.num, styles.second, { borderLeftColor: c.glassBorder }]}>{number(second, LILAC)}</View> : null}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, paddingVertical: space.md, paddingHorizontal: space.base },
  // From the top: a label that wraps ("op Instagram / vandaag") must not push its number up.
  nums: { flexDirection: 'row', alignItems: 'stretch' },
  num: { flex: 1 },
  second: { borderLeftWidth: 1, paddingLeft: space.base },
  big: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
});
