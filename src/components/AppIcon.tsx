import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { useAppIcons } from '@/store/icons';
import { useTheme } from '@/theme';
import Icon from './Icon';

/**
 * An app's own icon from the phone, or its first letter while the icons load
 * or when the phone has none. A website gets a globe. Decorative: the row or
 * button around it carries the name for screen readers.
 */
export default function AppIcon({
  packageName,
  label,
  size = 40,
  site = false,
}: {
  packageName: string;
  label: string;
  size?: number;
  site?: boolean;
}) {
  const { c, t } = useTheme();
  const icon = useAppIcons((s) => s.icons[packageName]);
  const load = useAppIcons((s) => s.load);

  useEffect(() => {
    void load();
  }, [load]);

  const radius = Math.round(size * 0.28);
  if (!site && icon) {
    return (
      <Image
        source={{ uri: `data:image/png;base64,${icon}` }}
        style={{ width: size, height: size, borderRadius: radius }}
        accessibilityIgnoresInvertColors
        accessible={false}
      />
    );
  }
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.fallback,
        { width: size, height: size, borderRadius: radius, backgroundColor: 'rgba(255,255,255,0.1)', borderColor: c.glassBorder },
      ]}
    >
      {site ? (
        <Icon name="globe" size={Math.round(size * 0.5)} color={c.link} />
      ) : (
        <Text style={[t.heading, { fontSize: Math.round(size * 0.42), lineHeight: Math.round(size * 0.5), color: c.textPrimary }]}>
          {label.charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
