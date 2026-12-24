import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { tr, trCount } from '@/i18n';
import { pickApps } from '@/services/appPicker';
import { useLostApps } from '@/store/lostApps';
import { space, useTheme } from '@/theme';

import { PrimaryButton } from './Buttons';
import GlassCard from './GlassCard';
import Icon from './Icon';

/** Some of your apps open without a pause, because iOS no longer knows them. Never silently. */
export default function LostAppsNotice() {
  const { c, t } = useTheme();
  const n = useLostApps((s) => s.ids.length);
  if (n === 0) return null;
  return (
    <GlassCard style={styles.card}>
      <View style={styles.row}>
        <Icon name="alert" size={22} color={c.amber} />
        <Text style={[t.heading, { flex: 1, color: c.textPrimary }]}>{tr('Choose your apps again')}</Text>
      </View>
      <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>
        {trCount(
          n,
          'Your iPhone no longer recognizes one of your apps, so it opens without a pause.',
          'Your iPhone no longer recognizes {n} of your apps, so they open without a pause.',
        )}
      </Text>
      <PrimaryButton label={tr('Choose apps')} onPress={() => void pickApps()} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, borderRadius: 24, borderColor: 'rgba(243,179,122,0.45)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
