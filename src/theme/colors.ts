/**
 * Aurora Glass (docs/DECISIONS.md, 2026-09-23): the app is dark-first and has
 * no light theme for now. Values come from the token table there and from the
 * mockup canvas; do not invent new colours, add them to the design first.
 */
export type Palette = {
  bg: string;
  /** The three background glows: sky top-left, violet right, emerald bottom. */
  glowSky: string;
  glowViolet: string;
  glowEmerald: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  /** Text on the primary gradient and on emerald fills. */
  textOnAccent: string;
  /** Active / on: switches, selected chips, progress. */
  accent: string;
  /** Links and status text. */
  link: string;
  /** Think first (AI) violet, and its tinted card. */
  violet: string;
  violetTo: string;
  violetTint: string;
  violetBorder: string;
  violetText: string;
  /** Feed filter card. */
  accentTint: string;
  accentBorder: string;
  /** Warnings and emergencies are amber, never red. */
  amber: string;
  amberTint: string;
  gradientFrom: string;
  gradientTo: string;
  glass: string;
  glassBorder: string;
  glassSoft: string;
  /** A raised surface for sheets, opaque so text stays readable. */
  sheet: string;
  tint: string;
  hairline: string;
  track: string;
  shadow: string;
  /** The 8's warm end, still used by the figure-8 components. */
  peach: string;
};

export const aurora: Palette = {
  bg: '#070A12',
  glowSky: '#38BDF8',
  glowViolet: '#A855F7',
  glowEmerald: '#10B981',

  textPrimary: '#F3F6FF',
  textSecondary: '#A7B0C8',
  textMuted: '#8E97AE',
  textOnAccent: '#04121A',

  accent: '#34D399',
  link: '#7DD3FC',

  violet: '#A855F7',
  violetTo: '#6366F1',
  violetTint: 'rgba(168,85,247,0.14)',
  violetBorder: 'rgba(168,85,247,0.4)',
  violetText: '#E9D5FF',

  accentTint: 'rgba(52,211,153,0.14)',
  accentBorder: 'rgba(52,211,153,0.4)',

  amber: '#F3B37A',
  amberTint: 'rgba(243,179,122,0.16)',

  gradientFrom: '#34D399',
  gradientTo: '#38BDF8',

  glass: 'rgba(255,255,255,0.06)',
  glassBorder: 'rgba(255,255,255,0.13)',
  glassSoft: 'rgba(255,255,255,0.04)',
  sheet: '#111624',
  tint: 'rgba(255,255,255,0.1)',
  hairline: 'rgba(255,255,255,0.12)',
  track: 'rgba(255,255,255,0.1)',
  shadow: 'rgba(0,0,0,0.35)',
  peach: '#FF9E80',
};

/** The pause screens at night: the same palette, glows dimmed further. */
export const night: Palette = { ...aurora };

/** Kept for compatibility with older imports; the app has one palette. */
export const light = aurora;

/** The 8's gradient, in Aurora colours. */
export const FIG8_GRADIENT = { from: '#34D399', to: '#38BDF8' } as const;

/** The orb: white core fading into sky and emerald. */
export const ORB_STOPS = ['#FFFFFF', '#D6F5FF', '#9BE7D0', '#34D399'] as const;
