import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, useColorScheme, type TextStyle } from 'react-native';

import { NIGHT_MODE_START_HOUR } from '@/config/constants';
import { aurora, night, type Palette } from './colors';
import { typography } from './typography';

type Theme = {
  c: Palette;
  t: Record<string, TextStyle>;
  /** True when the night variant of the pause screens should be used. */
  isNight: boolean;
  /** Android "Remove animations" / prefers-reduced-motion (CLAUDE.md rule 7). */
  reducedMotion: boolean;
  fontsLoaded: boolean;
};

const ThemeContext = createContext<Theme | null>(null);

export function isNightHour(date: Date, startHour = NIGHT_MODE_START_HOUR): boolean {
  const h = date.getHours();
  return h >= startHour || h < 6;
}

export function ThemeProvider({
  children,
  fontsLoaded = false,
  forceNight,
}: {
  children: React.ReactNode;
  fontsLoaded?: boolean;
  /** Pause screens at night dim their glows; the palette itself is always Aurora. */
  forceNight?: boolean;
}) {
  const scheme = useColorScheme();
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (alive) setReducedMotion(v);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const isNight = forceNight ?? (scheme === 'dark' || isNightHour(new Date()));
  // A nested provider (the pause screens) inherits the fonts from the root one.
  const parent = useContext(ThemeContext);
  const fonts = fontsLoaded || (parent?.fontsLoaded ?? false);

  const value = useMemo<Theme>(
    () => ({
      c: isNight && forceNight !== undefined ? night : aurora,
      t: typography(fonts),
      isNight,
      reducedMotion,
      fontsLoaded: fonts,
    }),
    [isNight, forceNight, reducedMotion, fonts],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
