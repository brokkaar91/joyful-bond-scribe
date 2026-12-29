/**
 * The colors of Turtle Mode (docs/TURTLE.md): a sunny beach by day, the deep sea
 * at night. The names in the first half are what every screen has always used; the
 * second half is for the game. New colors go here, never in a screen.
 */
export type Palette = {
  bg: string;
  /** The clouds at the top of a screen by day, the light from above at night. */
  cloud: string;
  /** The outline of the turtle and everything that can be pressed. */
  ink: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  /** Text on lime, gold and mint. */
  textOnAccent: string;
  /** Active / on: switches, selected chips, progress. */
  accent: string;
  /** Links and status text. */
  link: string;
  /** Premium. */
  violet: string;
  violetTo: string;
  violetTint: string;
  violetBorder: string;
  violetText: string;
  /** "Done for today", the third button on a pause. */
  violetButton: string;
  violetButtonBorder: string;
  /** Mint for highlighted cards. */
  accentTint: string;
  accentBorder: string;
  /** Warnings and emergencies are amber, never red. */
  amber: string;
  amberTint: string;
  amberBorder: string;
  gradientFrom: string;
  gradientTo: string;
  /** A card, its line, and the thicker edge it stands on. */
  glass: string;
  glassBorder: string;
  glassSoft: string;
  edge: string;
  /** A sheet that comes up from below. */
  sheet: string;
  tint: string;
  hairline: string;
  /** The empty part of a bar. */
  track: string;
  shadow: string;

  // ---- the game
  lime: string;
  limeEdge: string;
  /** The full part of a bar, and the light on it. */
  bar: string;
  barLight: string;
  gold: string;
  goldTint: string;
  goldBorder: string;
  goldText: string;
  coral: string;
  coralTint: string;
  coralBorder: string;
  coralText: string;
  sky: string;
  skyTint: string;
  skyBorder: string;
  skyText: string;
  /** The empty part of the shield that drains. */
  drained: string;
  /** The round the turtle sits in on a pause. */
  halo: string;
};

export const day: Palette = {
  bg: '#FFF9EF',
  cloud: '#D9F5F0',
  ink: '#10243E',

  textPrimary: '#10243E',
  textSecondary: '#46586E',
  textMuted: '#5F7085',
  textOnAccent: '#10243E',

  accent: '#0E9484',
  link: '#0B7A6E',

  violet: '#E9A72B',
  violetTo: '#F8CB3A',
  violetTint: '#FFF3CF',
  violetBorder: '#F1D27A',
  violetText: '#8A5A00',
  violetButton: '#E4F4FF',
  violetButtonBorder: '#A9DAF7',

  accentTint: '#E3F9F4',
  accentBorder: '#9BE3D5',

  amber: '#A85400',
  amberTint: '#FFEBD0',
  amberBorder: '#F6C48A',

  gradientFrom: '#C4F542',
  gradientTo: '#A6E80F',

  glass: '#FFFFFF',
  glassBorder: '#CFE8E3',
  glassSoft: '#FFFDF8',
  edge: '#BFDFD8',
  sheet: '#FFFDF8',
  tint: 'rgba(16,36,62,0.07)',
  hairline: '#E4EFEC',
  track: '#CDEFE8',
  shadow: 'rgba(16,36,62,0.10)',

  lime: '#B2F21E',
  limeEdge: '#0C4A4A',
  bar: '#8FDB12',
  barLight: '#C9F76A',
  gold: '#F8CB3A',
  goldTint: '#FFF4D1',
  goldBorder: '#F5DC8F',
  goldText: '#805300',
  coral: '#F2707A',
  coralTint: '#FFE9E4',
  coralBorder: '#FBC3B6',
  coralText: '#A93A2E',
  sky: '#7FD6FF',
  skyTint: '#E4F4FF',
  skyBorder: '#A9DAF7',
  skyText: '#155E95',
  drained: '#DDF3EE',
  halo: '#CFF6EC',
};

export const night: Palette = {
  bg: '#0A1C30',
  cloud: '#12324C',
  ink: '#061425',

  textPrimary: '#F4FBFF',
  textSecondary: '#B7CBDA',
  textMuted: '#93ABBE',
  textOnAccent: '#10243E',

  accent: '#48E3C2',
  link: '#6DEBD0',

  violet: '#F8CB3A',
  violetTo: '#FFE07A',
  violetTint: '#33300F',
  violetBorder: '#7A661C',
  violetText: '#FFE38A',
  violetButton: '#153B59',
  violetButtonBorder: '#2B6690',

  accentTint: '#0F3B41',
  accentBorder: '#1F7A72',

  amber: '#FFC27A',
  amberTint: '#3A2A17',
  amberBorder: '#80592A',

  gradientFrom: '#C4F542',
  gradientTo: '#A6E80F',

  glass: '#12304A',
  glassBorder: '#224B6B',
  glassSoft: '#0E2740',
  edge: '#0A2238',
  sheet: '#10293F',
  tint: 'rgba(255,255,255,0.10)',
  hairline: '#1E4261',
  track: '#1C4562',
  shadow: 'rgba(0,0,0,0.30)',

  lime: '#B2F21E',
  limeEdge: '#4E7A05',
  bar: '#A6E80F',
  barLight: '#D2FA7E',
  gold: '#F8CB3A',
  goldTint: '#33300F',
  goldBorder: '#7A661C',
  goldText: '#FFE38A',
  coral: '#FF9088',
  coralTint: '#3B2430',
  coralBorder: '#7D4450',
  coralText: '#FFB9B0',
  sky: '#7FD6FF',
  skyTint: '#153B59',
  skyBorder: '#2B6690',
  skyText: '#A9E1FF',
  drained: '#1A4059',
  halo: '#13405A',
};

/** What each word of the agreement looks like: a fill to stand on, and the same color as text. */
export type Tone = 'mint' | 'lime' | 'sky' | 'gold' | 'coral';
export function toneOf(c: Palette, tone: Tone): { fill: string; tint: string; border: string; text: string } {
  switch (tone) {
    case 'mint':
      return { fill: '#7DEBD3', tint: c.accentTint, border: c.accentBorder, text: c.link };
    case 'lime':
      return { fill: '#C4F542', tint: c.accentTint, border: c.accentBorder, text: c.link };
    case 'sky':
      return { fill: '#A9E1FF', tint: c.skyTint, border: c.skyBorder, text: c.skyText };
    case 'gold':
      return { fill: '#FBD75A', tint: c.goldTint, border: c.goldBorder, text: c.goldText };
    case 'coral':
      return { fill: '#FFB4A2', tint: c.coralTint, border: c.coralBorder, text: c.coralText };
  }
}
