import React from 'react';
import { Text, View, type TextStyle } from 'react-native';

import { APP_NAME, APP_WORDS } from '@/config/brand';
import { useTheme } from '@/theme';
import { Turtle } from '@/turtle';

/** The mark: the turtle, looking over the shield he carries on his back (assets/brand/turtle). Always in his own shell. */
export default function Logo({ height = 34 }: { height?: number }) {
  return <Turtle pose="peek" height={height} skin="classic" />;
}

/** The mark with the name. */
export function LogoLockup({ height = 34, fontSize = 20, style }: { height?: number; fontSize?: number; style?: TextStyle }) {
  const { c, t } = useTheme();
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={APP_NAME} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Logo height={height} />
      <Text style={[t.title, { fontSize, lineHeight: Math.round(fontSize * 1.25), color: c.textPrimary }, style]}>
        {APP_WORDS[0]} <Text style={{ color: c.link }}>{APP_WORDS[1]}</Text>
      </Text>
    </View>
  );
}
