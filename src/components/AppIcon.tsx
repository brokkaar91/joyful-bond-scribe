import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { BRAND_ICONS } from '@/data/brandIcons';
import { useAppIcons } from '@/store/icons';
import { useTheme } from '@/theme';
import AppLabel, { useDrawnByPhone } from './AppLabel';
import Icon from './Icon';

/**
 * An app's own icon from the phone; for well-known apps the phone has no icon
 * for (not installed, or still loading), the built-in one; otherwise its
 * first letter. A website gets a globe. An iPhone draws the icon of any other
 * app itself (AppLabel). Decorative: the row or button around it carries the
 * name for screen readers.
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
  const drawn = useDrawnByPhone(packageName);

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
  const brand = site ? undefined : BRAND_ICONS[packageName];
  if (brand) {
    const glyph = Math.round(size * 0.58);
    return (
      <View
        importantForAccessibility="no-hide-descendants"
        style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden' }}
      >
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          {brand.bg === 'instagram' ? (
            <Defs>
              <LinearGradient id="ig" x1="0" y1="1" x2="1" y2="0">
                <Stop offset="0" stopColor="#FEDA75" />
                <Stop offset="0.25" stopColor="#FA7E1E" />
                <Stop offset="0.5" stopColor="#D62976" />
                <Stop offset="0.75" stopColor="#962FBF" />
                <Stop offset="1" stopColor="#4F5BD5" />
              </LinearGradient>
            </Defs>
          ) : null}
          <Rect width={size} height={size} fill={brand.bg === 'instagram' ? 'url(#ig)' : brand.bg} />
        </Svg>
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <Svg width={glyph} height={glyph} viewBox="0 0 24 24">
            <Path d={brand.d} fill={brand.fg} fillRule={brand.evenOdd ? 'evenodd' : 'nonzero'} />
          </Svg>
        </View>
      </View>
    );
  }
  if (drawn && !site) return <AppLabel packageName={packageName} part="icon" size={size} />;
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
  center: { alignItems: 'center', justifyContent: 'center' },
});
