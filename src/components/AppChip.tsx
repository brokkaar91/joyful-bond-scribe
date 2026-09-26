import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { radius, space, useTheme } from '@/theme';
import AppIcon from './AppIcon';

/**
 * The app chip at the top of a pause: "Instagram · 3rd time today", with the
 * app's own icon from the phone, or its first letter when there is none.
 */
export default function AppChip({
  label,
  detail,
  packageName,
  tone = 'neutral',
}: {
  label: string;
  detail?: string;
  /** The phone's own icon for this app is shown when there is one. */
  packageName?: string;
  tone?: 'neutral' | 'warning';
}) {
  const { c, t } = useTheme();
  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: tone === 'warning' ? c.amberTint : c.glass,
          borderColor: c.glassBorder,
        },
      ]}
    >
      <AppIcon packageName={packageName ?? ''} label={label} size={22} />
      <Text style={[t.caption, { color: c.textPrimary, fontWeight: '700' }]}>{label}</Text>
      {detail ? <Text style={[t.caption, { color: c.textMuted }]}>· {detail}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    alignSelf: 'center',
    paddingVertical: 6,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
});
