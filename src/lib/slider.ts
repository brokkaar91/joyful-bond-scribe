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
  if (h === 0) return `${r}m`;
  return r === 0 ? tr('{h}h', { h }) : tr('{h}h {m}m', { h, m: r });
}

/** A block's hours on a 0–24 track. `to` is stored 0–23, where 0 means midnight at the end of the day. */
export function hourPosition(hour: number, end: boolean): number {
  const h = end && hour === 0 ? 24 : hour;
  return Math.min(24, Math.max(0, h)) / 24;
}

/** The hour a finger at `fraction` points to: a start is 0–23, an end 1–24 (24 is stored as 0). */
export function hourAt(fraction: number, end: boolean): number {
  const h = Math.round(Math.min(1, Math.max(0, fraction)) * 24);
  if (end) return Math.max(1, h) % 24;
  return Math.min(23, h);
}

/** The filled parts of the track: one span, or two when the block runs through the night. */
export function rangeSpans(from: number, to: number): [number, number][] {
  const a = hourPosition(from, false);
  const b = hourPosition(to, true);
  if (a === b) return [];
  return a < b ? [[a, b]] : [[a, 1], [0, b]];
}

/** Which thumb a touch at `fraction` grabs: the nearer one, the end on a tie. */
export function nearerThumb(fraction: number, from: number, to: number): 'from' | 'to' {
  const df = Math.abs(fraction - hourPosition(from, false));
  const dt = Math.abs(fraction - hourPosition(to, true));
  return df < dt ? 'from' : 'to';
}
