import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, useColorScheme, type TextStyle } from 'react-native';

import { day, night, type Palette } from './colors';
import { isNightHour } from './night';
import { typography } from './typography';

type Theme = {
  c: Palette;
  t: Record<string, TextStyle>;
  /** The deep sea instead of the beach: the phone's dark mode, or a shield late in the evening. */
  isNight: boolean;
  /** Android "Remove animations" / prefers-reduced-motion (CLAUDE.md rule 7). */
  reducedMotion: boolean;
  fontsLoaded: boolean;
};

export type Look = 'auto' | 'light' | 'dark';

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({
  children,
  fontsLoaded = false,
  forceNight,
  look = 'auto',
}: {
  children: React.ReactNode;
  fontsLoaded?: boolean;
  /** The shields: late in the evening they are dark, whatever the phone says. A bright screen in bed is what we want to avoid. */
  forceNight?: boolean;
  /** What was chosen in the settings; "auto" follows the phone. */
  look?: Look;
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

  // A nested provider (the pause screens) inherits the fonts and the look from the root one.
  const parent = useContext(ThemeContext);
  const dark = look === 'dark' || (look === 'auto' && scheme === 'dark');
  const isNight = forceNight ?? (parent ? parent.isNight || isNightHour(new Date()) : dark);
  const fonts = fontsLoaded || (parent?.fontsLoaded ?? false);

  const value = useMemo<Theme>(
    () => ({
      c: isNight ? night : day,
      t: typography(fonts),
      isNight,
      reducedMotion,
      fontsLoaded: fonts,
    }),
    [isNight, reducedMotion, fonts],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
