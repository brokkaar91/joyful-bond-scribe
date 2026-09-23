/**
 * F1 — when the Feed filter should step in (SPEC.md §6). Pure, so the rules the
 * user sets in Settings → Feed filter are unit-tested rather than trusted.
 */

/** Per surface, keyed `package:surface`, as saved by Settings → Feed filter. */
export type FeedFilterEnabled = Record<string, boolean>;

/**
 * The accessibility service reports a feed surface on every content change, so
 * one visit to Reels arrives as a stream of events. One overlay per visit.
 */
export const FEED_BLOCK_REPEAT_MS = 3000;

export function feedSurfaceKey(packageName: string, view: string): string {
  return `${packageName}:${view}`;
}

/**
 * The packages with at least one surface switched on. These, and only these,
 * may have their screen read for the Feed filter (CLAUDE.md rule 2).
 */
export function filteredPackages(enabled: FeedFilterEnabled): string[] {
  const packages = new Set<string>();
  for (const [key, on] of Object.entries(enabled)) {
    if (!on) continue;
    const split = key.lastIndexOf(':');
    if (split > 0) packages.add(key.slice(0, split));
  }
  return [...packages];
}

export function shouldBlockFeed(params: {
  enabled: FeedFilterEnabled;
  packageName: string;
  view: string;
  /** "Let me carry on" buys a window without the filter. */
  graceUntil: number | null;
  /** When the overlay was last shown for this package. */
  lastShownAt: number | null;
  /** Another pause or overlay of ours is already on screen. */
  busy: boolean;
  now: number;
}): boolean {
  const { enabled, packageName, view, graceUntil, lastShownAt, busy, now } = params;
  if (busy) return false;
  if (!enabled[feedSurfaceKey(packageName, view)]) return false;
  if (graceUntil !== null && graceUntil > now) return false;
  if (lastShownAt !== null && now - lastShownAt < FEED_BLOCK_REPEAT_MS) return false;
  return true;
}
