import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

/** The lime of the first button, filling whatever it is put in. */
export default function ButtonFill({ radius }: { radius: number }) {
  const { c } = useTheme();
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: c.lime }]} />;
}
