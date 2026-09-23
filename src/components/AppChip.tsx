import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { radius, space, useTheme } from '@/theme';

/**
 * The app chip at the top of a pause: "Instagram · 3rd time today".
 * The icon comes from the native AppList (launcher icons, via <queries>);
 * when it is missing we fall back to the first letter.
 */
export default function AppChip({
  label,
  detail,
  iconBase64,
  tone = 'neutral',
}: {
  label: string;
  detail?: string;
  iconBase64?: string | null;
  tone?: 'neutral' | 'warning';
}) {
  const { c, t } = useTheme();
  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: tone === 'warning' ? 'rgba(178,94,18,0.12)' : c.glassSoft,
          borderColor: c.glassBorder,
        },
      ]}
    >
      {iconBase64 ? (
        <Image
          source={{ uri: `data:image/png;base64,${iconBase64}` }}
          style={styles.icon}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <View style={[styles.icon, styles.letter, { backgroundColor: c.tint }]}>
          <Text style={[t.caption, { color: c.accentViolet, fontWeight: '700' }]}>
            {label.charAt(0).toUpperCase()}
          </Text>
        </View>
      )}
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
  icon: { width: 20, height: 20, borderRadius: 6 },
  letter: { alignItems: 'center', justifyContent: 'center' },
});
