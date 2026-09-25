import { Platform, type TextStyle } from 'react-native';

/**
 * Aurora type: Bricolage Grotesque for headings and numbers, DM Sans for
 * everything else (docs/DECISIONS.md). The files are loaded in
 * src/app/_layout.tsx; until they are ready we fall back to the platform sans
 * so nothing renders blank.
 */
export const fontFamily = {
  display: 'BricolageGrotesque_800ExtraBold',
  displayBold: 'BricolageGrotesque_700Bold',
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
} as const;

const fallback = Platform.select({ android: 'sans-serif', default: 'System' });

function font(weight: keyof typeof fontFamily, loaded: boolean): string {
  return loaded ? fontFamily[weight] : (fallback as string);
}

export function typography(loaded: boolean): Record<string, TextStyle> {
  // Without the real fonts the heading weight has to come from fontWeight.
  const heavy: TextStyle = loaded ? {} : { fontWeight: '800' };
  return {
    display: { fontFamily: font('display', loaded), fontSize: 32, lineHeight: 36, letterSpacing: -0.6, ...heavy },
    title: { fontFamily: font('display', loaded), fontSize: 26, lineHeight: 30, letterSpacing: -0.4, ...heavy },
    heading: { fontFamily: font('bold', loaded), fontSize: 16, lineHeight: 21, ...(loaded ? {} : { fontWeight: '700' }) },
    body: { fontFamily: font('regular', loaded), fontSize: 16, lineHeight: 24 },
    bodyMedium: { fontFamily: font('medium', loaded), fontSize: 16, lineHeight: 24 },
    label: {
      fontFamily: font('bold', loaded),
      fontSize: 12,
      letterSpacing: 0.96,
      textTransform: 'uppercase',
      ...(loaded ? {} : { fontWeight: '700' }),
    },
    caption: { fontFamily: font('medium', loaded), fontSize: 13, lineHeight: 18 },
    // No font padding: Android adds extra space above DM Sans, which pushed
    // button labels below the middle of the button.
    button: {
      fontFamily: font('bold', loaded),
      fontSize: 16,
      lineHeight: 22,
      includeFontPadding: false,
      ...(loaded ? {} : { fontWeight: '700' }),
    },
    numeric: { fontFamily: font('display', loaded), fontSize: 34, lineHeight: 38, letterSpacing: -0.6, ...heavy },
    stat: { fontFamily: font('display', loaded), fontSize: 22, lineHeight: 26, ...heavy },
  };
}
