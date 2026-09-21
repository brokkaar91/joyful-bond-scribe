/**
 * The geometry of THE 8 — ported from design/fig8.py (`points()` / `path()`).
 *
 * A vertical lemniscate of Bernoulli. The curve starts at the crossing in the
 * middle, goes up-left into the TOP loop first (breathe in), comes back through
 * the crossing and travels the BOTTOM loop (breathe out), ending where it
 * started. One trip = 8 seconds = one loop.
 */

/** 0.35355 = max |sin t cos t / (1 + sin²t)|, the curve's half-width in unit space. */
const HALF_WIDTH_UNIT = 0.35355;

export type Point = { x: number; y: number };

/**
 * Sample the 8. `n` segments produce `n + 1` points; the last equals the first,
 * which is what closes the path.
 */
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
    const X = (s * Math.cos(t)) / d;
    const Y = Math.cos(t) / d;
    out.push({ x: cx + X * sx, y: cy + Y * sy });
  }
  return out;
}

/** The same curve as an SVG path string, closed with `Z`. */
export function path(w: number, h: number, pad: number, n = 240): string {
  const pts = points(w, h, pad, n);
  const body = pts
    .slice(0, -1)
    .map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' L ');
  return `M ${body} Z`;
}

/**
 * Cumulative arc length at every sampled point, normalised to 0..1.
 *
 * The parametrisation of a lemniscate is NOT constant-speed: sampling `t`
 * evenly bunches points near the crossing. The orb must travel at a constant
 * speed (SPEC.md §0), so we look points up by distance travelled, not by `t`.
 */
export function arcLengths(pts: Point[]): number[] {
  const acc: number[] = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    total += Math.hypot(b.x - a.x, b.y - a.y);
    acc.push(total);
  }
  return total === 0 ? acc.map(() => 0) : acc.map((v) => v / total);
}

/**
 * Resample the curve so consecutive points are an equal distance apart.
 * The result is what the orb walks: index `i` of `steps` is exactly
 * `i / steps` of the way around, so a linear clock gives constant speed.
 */
export function evenPoints(w: number, h: number, pad: number, steps = 240): Point[] {
  const pts = points(w, h, pad, Math.max(steps * 4, 480));
  const s = arcLengths(pts);
  const out: Point[] = [];
  let j = 0;
  for (let i = 0; i <= steps; i++) {
    const target = i / steps;
    while (j < s.length - 2 && s[j + 1]! < target) j++;
    const s0 = s[j]!;
    const s1 = s[j + 1]!;
    const f = s1 - s0 < 1e-9 ? 0 : (target - s0) / (s1 - s0);
    const p0 = pts[j]!;
    const p1 = pts[j + 1]!;
    out.push({ x: p0.x + (p1.x - p0.x) * f, y: p0.y + (p1.y - p0.y) * f });
  }
  return out;
}

/**
 * The real length, in points, of the polyline `path()` produces.
 *
 * The stroke is animated with strokeDasharray / strokeDashoffset in user units,
 * so we need the actual length rather than SVG's `pathLength` attribute (which
 * react-native-svg does not expose). Dash offsets are measured along the curve,
 * which is what makes a linear offset a constant-speed draw.
 */
export function pathLength(w: number, h: number, pad: number, n = 240): number {
  const pts = points(w, h, pad, n);
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

/**
 * The point at the top of the upper loop — where the logo's dot sits.
 * fig8.py uses `points()[60]` of 240 samples, a quarter of the way round.
 */
export function topOfUpperLoop(w: number, h: number, pad: number): Point {
  const pts = points(w, h, pad, 240);
  return pts[60]!;
}
