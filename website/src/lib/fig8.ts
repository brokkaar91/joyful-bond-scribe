/**
 * The same figure-8 geometry the app uses, ported from design/fig8.py.
 *
 * Kept as its own small copy rather than imported across the project boundary,
 * so the website builds on its own. If the curve ever changes, change both:
 * src/components/fig8.ts in the app and this file.
 */
const HALF_WIDTH_UNIT = 0.35355;

export type Point = { x: number; y: number };

export function points(w: number, h: number, pad: number, n = 240): Point[] {
  const cx = w / 2;
  const cy = h / 2;
  const sx = (w / 2 - pad) / HALF_WIDTH_UNIT;
  const sy = h / 2 - pad;
  const out: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const t = Math.PI / 2 + (2 * Math.PI * i) / n;
    const s = Math.sin(t);
    const d = 1 + s * s;
    out.push({ x: cx + ((s * Math.cos(t)) / d) * sx, y: cy + (Math.cos(t) / d) * sy });
  }
  return out;
}

export function path(w: number, h: number, pad: number, n = 240): string {
  const pts = points(w, h, pad, n);
  const body = pts
    .slice(0, -1)
    .map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' L ');
  return `M ${body} Z`;
}

/** The real length of that polyline, for the stroke's dash animation. */
export function pathLength(w: number, h: number, pad: number, n = 240): number {
  const pts = points(w, h, pad, n);
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
  }
  return total;
}

/** Where the logo's dot sits: the top of the upper loop. */
export function topOfUpperLoop(w: number, h: number, pad: number): Point {
  return points(w, h, pad, 240)[60]!;
}

/** The years projection, so the site's calculator matches the app exactly. */
export function yearsLost(dailyHours: number, age: number): number {
  if (dailyHours <= 0) return 0;
  return (dailyHours * Math.max(0, 80 - age)) / 16;
}
