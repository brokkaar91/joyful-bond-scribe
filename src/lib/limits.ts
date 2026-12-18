/**
 * A limit that runs out while the app is open (Geoff, 2026-12-18: a limit goes
 * before a pause, also in the middle of an app). Pure, so it is tested.
 */

/**
 * When the limit runs out for a session that began at `startedAt`, with
 * `usedMin` already used today before it. Null when there is no limit, or when
 * it was already used up on opening: that open already had the longer pause,
 * so it is not interrupted again.
 */
export function limitEndsAt(startedAt: number, usedMin: number, limitMin: number): number | null {
  if (limitMin <= 0) return null;
  const left = limitMin - usedMin;
  return left > 0 ? startedAt + left * 60_000 : null;
}

/** The earliest of the times given, or null when there are none. */
export function earliest(...times: (number | null | undefined)[]): number | null {
  const set = times.filter((t): t is number => typeof t === 'number' && Number.isFinite(t));
  return set.length > 0 ? Math.min(...set) : null;
}
