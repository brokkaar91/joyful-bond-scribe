import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { tr, trCount } from '@/i18n';
import { formatMinutes } from '@/lib/format';
import { space, useTheme } from '@/theme';

import AppIcon from './AppIcon';
import Icon from './Icon';

export type PremiumApp = { pkg: string; label: string; /** Minutes a day before ScreenLimit; 0 when not measured. */ usual: number; free: boolean };

/** More rows and the plans fall off the screen. */
const SHOWN = 3;

/**
 * Free against Premium with the person's own apps (Geoff, 2026-12-25): which
 * one is protected now, and which ones open without a pause. Every function is
 * in both, so a list of functions said nothing.
 */
export default function YourAppsPremium({ apps }: { apps: PremiumApp[] }) {
  const { c, t } = useTheme();
  const shown = apps.slice(0, SHOWN);
  const more = apps.length - shown.length;
  const shield = (
    <View style={[styles.mark, { backgroundColor: c.accentTint }]}>
      <Icon name="shield" size={18} color={c.accent} strokeWidth={2.2} />
    </View>
  );
  const open = <Text style={[t.caption, { fontWeight: '700', color: c.amber }]}>{tr('open')}</Text>;
  const row = (key: string, icon: React.ReactNode, name: string, detail: string, free: boolean) => (
    <View key={key} accessible accessibilityLabel={`${name}. ${free ? tr('Free: protected') : tr('Free: opens without a pause')}. ${tr('Premium: protected')}`} style={[styles.row, { borderTopColor: c.hairline }]}>
      {icon}
      <View style={{ flex: 1, gap: 1 }}>
        <Text numberOfLines={1} style={[t.bodyMedium, { fontSize: 15, color: c.textPrimary }]}>{name}</Text>
        {detail ? <Text numberOfLines={1} style={[t.caption, { color: c.textSecondary }]}>{detail}</Text> : null}
      </View>
      <View style={styles.cell}>{free ? shield : open}</View>
      <View style={styles.cell}>{shield}</View>
    </View>
  );
  return (
    <View style={{ gap: space.md }}>
      <View style={[styles.card, { borderColor: c.glassBorder, backgroundColor: c.glass }]}>
        <View pointerEvents="none" style={[styles.column, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]} />
        <View style={styles.head}>
          <Text style={[t.label, { flex: 1, color: c.textSecondary }]}>{tr('Your apps')}</Text>
          <Text style={[t.caption, styles.headCell, { color: c.textSecondary }]}>{tr('Free')}</Text>
          <Text style={[t.caption, styles.headCell, { color: c.accent }]}>Premium</Text>
        </View>
        {shown.map((a) =>
          row(a.pkg, <AppIcon packageName={a.pkg} label={a.label} size={30} />, a.label, a.usual >= 1 ? tr('{time} a day', { time: formatMinutes(a.usual) }) : '', a.free),
        )}
        {more > 0 ? row('more', <View style={[styles.other, { backgroundColor: c.tint }]}><Icon name="plus" size={18} color={c.textSecondary} /></View>, trCount(more, 'And {n} more app', 'And {n} more apps'), '', false) : null}
        {row('sites', <View style={[styles.other, { backgroundColor: c.tint }]}><Icon name="globe" size={18} color={c.link} /></View>, tr('Websites'), '', false)}
      </View>
      <View style={styles.both}>
        <Icon name="check" size={18} color={c.accent} />
        <Text style={[t.body, { flex: 1, fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>{tr('Every function is in both: the pause, limits, Focus, the lock and your week.')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, borderWidth: 1, paddingHorizontal: space.md, paddingVertical: space.sm, overflow: 'hidden' },
  // Behind the Premium column, so the eye goes there.
  column: { position: 'absolute', top: 5, bottom: 5, right: 4, width: 72, borderRadius: 18, borderWidth: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  headCell: { width: 68, marginRight: -6, textAlign: 'center', fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, borderTopWidth: 1 },
  cell: { width: 56, alignItems: 'center' },
  mark: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  other: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  both: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
});
