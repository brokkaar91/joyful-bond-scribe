import { Platform, type TextStyle } from 'react-native';

/**
 * Lexend, in the sizes from the design system frame.
 * The font files are loaded in src/app/_layout.tsx; until they are ready we
 * fall back to the platform sans so nothing renders blank.
 */
export const fontFamily = {
  light: 'Lexend_300Light',
  regular: 'Lexend_400Regular',
  medium: 'Lexend_500Medium',
  semibold: 'Lexend_600SemiBold',
  bold: 'Lexend_700Bold',
} as const;

const fallback = Platform.select({ android: 'sans-serif', default: 'System' });

function font(weight: keyof typeof fontFamily, loaded: boolean): string {
  return loaded ? fontFamily[weight] : (fallback as string);
}

export function typography(loaded: boolean): Record<string, TextStyle> {
  return {
    display: { fontFamily: font('regular', loaded), fontSize: 38, lineHeight: 42 },
    title: { fontFamily: font('regular', loaded), fontSize: 30, lineHeight: 33 },
    heading: { fontFamily: font('bold', loaded), fontSize: 16, lineHeight: 21 },
    body: { fontFamily: font('regular', loaded), fontSize: 16, lineHeight: 24 },
    bodyMedium: { fontFamily: font('medium', loaded), fontSize: 16, lineHeight: 24 },
    label: {
      fontFamily: font('bold', loaded),
      fontSize: 12,
      letterSpacing: 0.72,
      textTransform: 'uppercase',
    },
    caption: { fontFamily: font('medium', loaded), fontSize: 12, lineHeight: 17 },
    button: { fontFamily: font('semibold', loaded), fontSize: 16, lineHeight: 20 },
    numeric: { fontFamily: font('semibold', loaded), fontSize: 34, lineHeight: 38 },
  };
}
