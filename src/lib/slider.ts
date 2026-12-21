import { tr } from '@/i18n';

/**
 * The hour slider (Geoff, 2026-10-03: design U2). Durations are picked from a
 * list of stops, evenly spaced on the track, so the start is fine-grained
 * (every 5 or 15 minutes) and the long end moves in bigger steps.
 */

function range(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  for (let v = from; v <= to; v += step) out.push(v);
  return out;
}

/** Strict mode: 15 min → 3 h by quarter hours, then → 12 h by half hours. */
export const STRICT_STOPS = [...range(15, 180, 15), ...range(210, 720, 30)];

/** Focus: 5 min → 1 h by 5 minutes, then → 4 h by quarter hours. */
export const FOCUS_STOPS = [...range(5, 60, 5), ...range(75, 240, 15)];

/** The stop closest to `value` (a value between stops, like "until 07:00", lands on its neighbour). */
export function nearestIndex(stops: readonly number[], value: number): number {
  let best = 0;
  for (let i = 1; i < stops.length; i++) {
    if (Math.abs(stops[i]! - value) < Math.abs(stops[best]! - value)) best = i;
  }
  return best;
}

/** Where on the track (0–1) a finger at `fraction` lands, as a stop index. */
export function indexAt(fraction: number, count: number): number {
  if (count <= 1) return 0;
  const f = Math.min(1, Math.max(0, fraction));
  return Math.round(f * (count - 1));
}

/** The track position (0–1) of a stop. */
export function positionOf(index: number, count: number): number {
  return count <= 1 ? 0 : index / (count - 1);
}

/** The last stop that may be chosen: stops above `max` are locked (free Focus). */
export function lastAllowed(stops: readonly number[], max?: number): number {
  if (max === undefined) return stops.length - 1;
  let last = 0;
  stops.forEach((s, i) => {
    if (s <= max) last = i;
  });
  return last;
}

/** "45m", "2h", "2h 30m" — the number above the track. */
export function durationLabel(min: number): string {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return tr('{m}m', { m: r });
  return r === 0 ? tr('{h}h', { h }) : tr('{h}h {m}m', { h, m: r });
}

/** The item a wheel rests on: its scroll offset in whole rows, kept within the list. */
export function wheelIndex(offset: number, itemHeight: number, count: number): number {
  if (!(itemHeight > 0) || count <= 0) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(offset / itemHeight)));
}
