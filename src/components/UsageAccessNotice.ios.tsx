import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { tr } from '@/i18n';
import { phoneRegion } from '@/i18n/detect';
import { mayShareMinutes } from '@/lib/iphoneUsage';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';

import { PrimaryButton } from './Buttons';
import GlassCard from './GlassCard';
import Icon from './Icon';

/** True while this iPhone does not share your minutes. Screens then show UsageAccessNotice instead of zeros. */
export function useNeedsUsageAccess(): boolean {
  return usePermissions((s) => s.checked && !s.usageStats);
}

/**
 * Where minutes would stand. An iPhone shares them only in the EU, and only
 * after a yes to that; the pause, the limits and the blocks work without.
 */
export default function UsageAccessNotice(_: { what?: string }) {
  const { c, t } = useTheme();
  const stepsIn = usePermissions((s) => s.accessibility);
  return (
    <GlassCard style={styles.card}>
      <View style={styles.row}>
        <Icon name="bars" size={22} color={c.link} />
        <Text style={[t.heading, { flex: 1, color: c.textPrimary }]}>
          {stepsIn ? tr('Your iPhone keeps your minutes to itself') : tr('Say yes to Screen Time')}
        </Text>
      </View>
      <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>
        {stepsIn
          ? tr('Apple only shares them with apps in the EU, and only when you say yes to that. Your pause, limits and blocks work without them.')
          : tr('Then your iPhone can put the pause in front of your apps. In the EU it can also share your minutes with ScreenLimit, on this phone only.')}
      </Text>
      {!stepsIn ? (
        <PrimaryButton label={tr('Allow Screen Time')} onPress={() => void PauseLoopNative.openAccessibilitySettings()} />
      ) : mayShareMinutes(phoneRegion()) ? (
        <PrimaryButton label={tr('Show my minutes')} onPress={() => void PauseLoopNative.openUsageAccessSettings()} />
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
