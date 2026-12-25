import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';

import AppIcon from './AppIcon';

const EDGE = 14;

/**
 * A piece of the person's own home screen: a wallpaper, the widget at its real
 * size and their apps under it. Only a picture: the screen around it says what
 * it is.
 */
export default function HomeScreenPicture({ apps, children }: { apps: { pkg: string; label: string }[]; children: (width: number) => React.ReactNode }) {
  const { c, t } = useTheme();
  const [width, setWidth] = useState(0);
  return (
    <View
      onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.phone, { borderColor: c.glassBorder }]}
    >
      {/* In a layer of its own: a percentage of the phone would leave out its padding (see PrimaryButton). */}
      <View style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="wall-sky" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#1C7FB0" stopOpacity={0.9} />
              <Stop offset="1" stopColor="#1C7FB0" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="wall-violet" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#7C3BC4" stopOpacity={0.85} />
              <Stop offset="1" stopColor="#7C3BC4" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="wall-emerald" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#0F7A5A" stopOpacity={0.9} />
              <Stop offset="1" stopColor="#0F7A5A" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="#0C1226" />
          <Ellipse cx="5%" cy="0%" rx="70%" ry="60%" fill="url(#wall-sky)" />
          <Ellipse cx="100%" cy="35%" rx="60%" ry="60%" fill="url(#wall-violet)" />
          <Ellipse cx="30%" cy="105%" rx="80%" ry="50%" fill="url(#wall-emerald)" />
        </Svg>
      </View>
      {width > 0 ? children(width - 2 * EDGE - 2) : <View style={{ height: 164 }} />}
      <View style={styles.apps}>
        {apps.slice(0, 4).map((a) => (
          <View key={a.pkg} style={styles.app}>
            <AppIcon packageName={a.pkg} label={a.label} size={46} />
            <Text numberOfLines={1} style={[t.caption, { fontSize: 11, lineHeight: 15, color: '#F3F6FF' }]}>
              {a.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  phone: { borderWidth: 1, borderRadius: 30, overflow: 'hidden', padding: EDGE, paddingTop: 18, gap: 18 },
  apps: { flexDirection: 'row', justifyContent: 'space-around' },
  app: { width: 66, alignItems: 'center', gap: 5 },
});
