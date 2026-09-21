/** 8pt grid with a 4 step, from the design system frame. */
export const space = { xs: 4, sm: 8, md: 12, base: 16, lg: 20, xl: 24, xxl: 32, xxxl: 40 } as const;

export const radius = { sm: 12, md: 16, lg: 22, xl: 28, sheet: 32, pill: 999 } as const;

/** Designs are drawn on a 390pt-wide frame. */
export const FRAME_WIDTH = 390;

/** Android touch targets must be at least this (CLAUDE.md rule 8). */
export const MIN_TOUCH = 48;
