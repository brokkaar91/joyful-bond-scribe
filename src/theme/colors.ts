/**
 * Dawn theme colours, taken from design/source/Dawn-DS-Designsystem.dc.html.
 * Do not invent new colours; add them to the design first.
 */
export const light = {
  bg: '#F6EEF4',
  bgTintPeach: '#FFD9C7',
  bgTintLilac: '#D9CCFF',
  bgTintMint: '#C9ECE4',

  textPrimary: '#2E2A3D',
  textSecondary: '#5F5973',
  textMuted: '#726C88',
  textOnAccent: '#FFFFFF',

  accentViolet: '#6A4CE0',
  accentBlue: '#2F6FB8',
  /** Warnings are amber, never red (CLAUDE.md design system). */
  amber: '#B25E12',

  gradientFrom: '#7A5CFA',
  gradientTo: '#5A3FD8',

  peach: '#FF9E80',

  glass: 'rgba(255,255,255,0.72)',
  glassBorder: 'rgba(255,255,255,0.9)',
  glassSoft: 'rgba(255,255,255,0.55)',
  tint: 'rgba(122,92,250,0.10)',
  subtle: 'rgba(255,255,255,0.05)',
  hairline: 'rgba(46,42,61,0.08)',
  track: 'rgba(46,42,61,0.08)',
  shadow: 'rgba(90,63,216,0.14)',
} as const;

/** Night variant of the pause screen (design/source/Dawn-P1n-Night.dc.html). */
export const night = {
  ...light,
  bg: '#15122A',
  textPrimary: '#F4F1FF',
  textSecondary: '#C3BBDF',
  textMuted: '#9C93BC',
  glass: 'rgba(255,255,255,0.07)',
  glassBorder: 'rgba(255,255,255,0.14)',
  glassSoft: 'rgba(255,255,255,0.05)',
  hairline: 'rgba(255,255,255,0.12)',
  track: 'rgba(255,255,255,0.14)',
  shadow: 'rgba(0,0,0,0.5)',
} as const;

export type Palette = typeof light;

/** The 8's gradient: peach at the top, violet at the bottom (SPEC.md §0). */
export const FIG8_GRADIENT = { from: '#FF9E80', to: '#7A5CFA' } as const;

/** The orb: radial white → peach → lilac → violet. */
export const ORB_STOPS = ['#FFFFFF', '#FFE3D6', '#E4D4FF', '#A993F5'] as const;
