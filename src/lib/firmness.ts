/** How long Think first asks (O6). For everything else there is one shield for everyone (Geoff, 2026-12-25). */
export type Firmness = 'gentle' | 'balanced' | 'strict';

export type PauseShape = {
  /** Rounds of 8 seconds: 1 = 8 s, 2 = 16 s, 3 = 24 s. */
  loops: number;
};

/** The longest pause per firmness, in rounds of 8 s. */
const MAX_LOOPS: Record<Firmness, number> = { gentle: 2, balanced: 3, strict: 4 };

/**
 * The shield before a website, and Think first, breathe a round longer with
 * every open today (Geoff, 2026-09-28), up to a maximum; tomorrow it is short
 * again. `priorOpensToday` does not count this one.
 */
export function pauseShape(firmness: Firmness, priorOpensToday: number): PauseShape {
  const growth = Math.min(firmness === 'gentle' ? 1 : 2, Math.max(0, priorOpensToday));
  return { loops: Math.min(MAX_LOOPS[firmness], (firmness === 'strict' ? 2 : 1) + growth) };
}
