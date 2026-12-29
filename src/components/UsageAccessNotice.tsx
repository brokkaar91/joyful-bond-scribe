import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PauseLoopNative } from '@/native/PauseLoopNative';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';
import { PrimaryButton } from './Buttons';
import GlassCard from './GlassCard';
import { tr } from '@/i18n';
import { Turtle } from '@/turtle';

/**
 * True when screen-time numbers cannot be real: the phone has not granted
 * usage access. Screens then show UsageAccessNotice instead of zeros.
 */
export function useNeedsUsageAccess(): boolean {
  return usePermissions((s) => s.nativeAvailable && s.checked && !s.usageStats);
}

/**
 * Every screen-time number comes from Android's own usage log, which needs
 * usage access first. Without it we say so, instead of showing 0 minutes.
 */
export default function UsageAccessNotice({ what = tr('your screen time') }: { what?: string }) {
  const { c, t } = useTheme();
  return (
    <GlassCard style={styles.card}>
      <View style={styles.row}>
        <Turtle pose="peek" height={64} move="idle" />
        <Text style={[t.heading, { flex: 1, color: c.textPrimary }]}>{tr('Allow usage access to see {what}', { what })}</Text>
      </View>
      <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>
        {tr('Your numbers come from Android’s own screen-time log on this phone. Without that switch there is nothing real to show, and we never guess.')}
      </Text>
      <PrimaryButton label={tr('Allow usage access')} onPress={() => void PauseLoopNative.openUsageAccessSettings()} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
