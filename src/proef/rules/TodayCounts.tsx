import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard, useOnShow } from '@/components';
import { tr } from '@/i18n';
import { dayKey } from '@/lib/day';
import { metersLabel } from '@/lib/doomscroll';
import { formatDecimal } from '@/lib/format';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';

/** Version Regels: what stood on Today as tiles, on top of Insights. */
export default function TodayCounts() {
  const { c, t } = useTheme();
  const opens = useUsage((s) => s.today.opens);
  const apps = useUsage((s) => s.apps);
  const pauses = useUsage((s) => s.pauseStats.total);
  const [meters, setMeters] = useState<number | null>(null);
  useOnShow(
    useCallback(() => {
      if (!PauseLoopNative.hasScrollMeter()) return;
      void PauseLoopNative.getScrolledMeters(dayKey(new Date()))
        .then((m) => setMeters(Object.values(m).reduce((a, b) => a + b, 0)))
        .catch(() => undefined);
    }, []),
  );
  const opened = apps.filter((a) => a.selected).reduce((sum, a) => sum + (opens?.[a.package] ?? 0), 0);
  const tiles = [
    { value: `${opened}×`, label: tr('opened today') },
    { value: String(pauses), label: tr('pauses today') },
    ...(meters !== null ? [{ value: metersLabel(meters, formatDecimal), label: tr('scrolled today') }] : []),
  ];
  return (
    <View style={styles.row}>
      {tiles.map((x) => (
        <GlassCard key={x.label} padded={false} accessible accessibilityLabel={`${x.value} ${x.label}`} style={styles.tile}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[t.numeric, { fontSize: 22, lineHeight: 27, color: c.textPrimary }]}>{x.value}</Text>
          <Text style={[t.caption, { fontSize: 13, lineHeight: 17, color: c.textSecondary }]}>{x.label}</Text>
        </GlassCard>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  tile: { flex: 1, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16 },
});
