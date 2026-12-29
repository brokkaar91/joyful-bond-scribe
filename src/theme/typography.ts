import { Platform, type TextStyle } from 'react-native';

/**
 * Turtle type: Baloo 2 for headings, numbers and buttons, Nunito for everything
 * that is read (docs/TURTLE.md). Both round, like the turtle. The files are loaded
 * in src/app/_layout.tsx; until they are ready we fall back to the platform sans
 * so nothing renders blank.
 */
export const fontFamily = {
  display: 'Baloo2_800ExtraBold',
  displayBold: 'Baloo2_700Bold',
  regular: 'Nunito_600SemiBold',
  medium: 'Nunito_700Bold',
  semibold: 'Nunito_800ExtraBold',
  bold: 'Nunito_800ExtraBold',
} as const;

const fallback = Platform.select({ android: 'sans-serif', default: 'System' });

function font(weight: keyof typeof fontFamily, loaded: boolean): string {
  return loaded ? fontFamily[weight] : (fallback as string);
}

export function typography(loaded: boolean): Record<string, TextStyle> {
  // Without the real fonts the heading weight has to come from fontWeight.
  const heavy: TextStyle = loaded ? {} : { fontWeight: '800' };
  const even: TextStyle = { includeFontPadding: false };
  return {
    display: { fontFamily: font('display', loaded), fontSize: 32, lineHeight: 36, letterSpacing: -0.3, ...even, ...heavy },
    title: { fontFamily: font('display', loaded), fontSize: 26, lineHeight: 31, letterSpacing: -0.2, ...even, ...heavy },
    heading: { fontFamily: font('displayBold', loaded), fontSize: 18, lineHeight: 23, ...even, ...(loaded ? {} : { fontWeight: '700' }) },
    body: { fontFamily: font('regular', loaded), fontSize: 16, lineHeight: 23 },
    bodyMedium: { fontFamily: font('medium', loaded), fontSize: 16, lineHeight: 23, ...(loaded ? {} : { fontWeight: '600' }) },
    label: { fontFamily: font('bold', loaded), fontSize: 13, letterSpacing: 0.3, ...(loaded ? {} : { fontWeight: '700' }) },
    caption: { fontFamily: font('medium', loaded), fontSize: 13, lineHeight: 18 },
    // No font padding: Android adds extra space above, which pushed button labels below the middle of the button.
    button: { fontFamily: font('display', loaded), fontSize: 17, lineHeight: 23, ...even, ...heavy },
    numeric: { fontFamily: font('display', loaded), fontSize: 36, lineHeight: 40, letterSpacing: -0.4, ...even, ...heavy },
    stat: { fontFamily: font('display', loaded), fontSize: 23, lineHeight: 28, ...even, ...heavy },
  };
}
