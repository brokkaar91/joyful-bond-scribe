import React from 'react';
import { SystemBars } from 'react-native-edge-to-edge';

import { useTheme } from './ThemeProvider';

/**
 * The clock at the top and Android's buttons at the bottom, in the look of the
 * screens around it: dark by day, light at night. The last one that came on wins,
 * so a dark shield on a light phone takes them along (seen on a real Android,
 * 2026-12-29: the clock was gone).
 */
export default function Bars() {
  const { isNight } = useTheme();
  return <SystemBars style={isNight ? 'light' : 'dark'} />;
}
