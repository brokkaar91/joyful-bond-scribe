import {
  arcLengths,
  evenPoints,
  path,
  pathLength,
  points,
  topOfUpperLoop,
} from '@/components/fig8';

const W = 180;
const H = 272;
const PAD = 14;

describe('the 8 geometry (design/fig8.py)', () => {
  it('samples n + 1 points and closes on itself', () => {
    const pts = points(W, H, PAD, 240);
    expect(pts).toHaveLength(241);
    expect(pts[240]!.x).toBeCloseTo(pts[0]!.x, 6);
    expect(pts[240]!.y).toBeCloseTo(pts[0]!.y, 6);
  });

  it('starts at the crossing in the middle', () => {
    const pts = points(W, H, PAD);
    expect(pts[0]!.x).toBeCloseTo(W / 2, 6);
    expect(pts[0]!.y).toBeCloseTo(H / 2, 6);
  });

  it('goes up into the top loop first, and left of centre', () => {
    const pts = points(W, H, PAD);
    // y decreases upwards on screen.
    expect(pts[10]!.y).toBeLessThan(H / 2);
    expect(pts[10]!.x).toBeLessThan(W / 2);
  });

  it('travels the bottom loop in the second half', () => {
    const pts = points(W, H, PAD, 240);
    expect(pts[180]!.y).toBeGreaterThan(H / 2);
  });

  it('stays inside the box, respecting the padding', () => {
    const pts = points(W, H, PAD);
    pts.forEach((p) => {
      expect(p.x).toBeGreaterThanOrEqual(PAD - 0.5);
      expect(p.x).toBeLessThanOrEqual(W - PAD + 0.5);
      expect(p.y).toBeGreaterThanOrEqual(PAD - 0.5);
      expect(p.y).toBeLessThanOrEqual(H - PAD + 0.5);
    });
  });

  it('mirrors the top loop onto the bottom loop', () => {
    const pts = points(W, H, PAD, 240);
    // Half a turn later (t + π) the curve is at the same x, mirrored in y:
    // X(t + π) = X(t) and Y(t + π) = −Y(t). That is what makes the bottom loop
    // the exact reflection of the top one — breathe out mirrors breathe in.
    const a = pts[30]!;
    const b = pts[150]!;
    expect(b.x - W / 2).toBeCloseTo(a.x - W / 2, 4);
    expect(b.y - H / 2).toBeCloseTo(-(a.y - H / 2), 4);
  });

  it('renders a closed SVG path', () => {
    const d = path(W, H, PAD);
    expect(d.startsWith('M ')).toBe(true);
    expect(d.endsWith(' Z')).toBe(true);
    expect(d.split(' L ')).toHaveLength(240);
  });

  it('puts the logo dot on top of the upper loop', () => {
    const top = topOfUpperLoop(W, H, PAD);
    expect(top.y).toBeLessThan(H / 4);
    expect(top.x).toBeCloseTo(W / 2, 0);
  });
});

describe('pathLength', () => {
  it('is the polyline length the stroke dash units are measured in', () => {
    const pts = points(W, H, PAD, 240);
    let manual = 0;
    for (let i = 1; i < pts.length; i++) {
      manual += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
    }
    expect(pathLength(W, H, PAD)).toBeCloseTo(manual, 6);
  });

  it('is longer than a circle drawn in the same box, as an 8 must be', () => {
    // A rough sanity bound: the 8 crosses the box twice, so it is well over the
    // perimeter of a circle of the box's smaller half-dimension.
    expect(pathLength(W, H, PAD)).toBeGreaterThan(2 * Math.PI * (W / 2 - PAD));
  });

  it('scales with the box', () => {
    expect(pathLength(W * 2, H * 2, PAD)).toBeGreaterThan(pathLength(W, H, PAD));
  });

  it('is finite and positive for a tiny logo mark', () => {
    const len = pathLength(18, 28, 2);
    expect(Number.isFinite(len)).toBe(true);
    expect(len).toBeGreaterThan(0);
  });
});

describe('constant-speed resampling', () => {
  it('arcLengths runs from 0 to 1, monotonically', () => {
    const s = arcLengths(points(W, H, PAD));
    expect(s[0]).toBe(0);
    expect(s[s.length - 1]).toBeCloseTo(1, 10);
    for (let i = 1; i < s.length; i++) expect(s[i]!).toBeGreaterThanOrEqual(s[i - 1]!);
  });

  it('evenPoints spaces the samples equally, so the orb moves at constant speed', () => {
    const pts = evenPoints(W, H, PAD, 240);
    expect(pts).toHaveLength(241);
    const gaps: number[] = [];
    for (let i = 1; i < pts.length; i++) {
      gaps.push(Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y));
    }
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const worst = Math.max(...gaps.map((g) => Math.abs(g - mean) / mean));
    // The raw t-parametrisation is off by several hundred per cent here;
    // after resampling every step must be within 5 % of the average.
    expect(worst).toBeLessThan(0.05);
  });

  it('the raw parametrisation really is uneven (so the resampling matters)', () => {
    const pts = points(W, H, PAD, 240);
    const gaps: number[] = [];
    for (let i = 1; i < pts.length; i++) {
      gaps.push(Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y));
    }
    expect(Math.max(...gaps) / Math.min(...gaps)).toBeGreaterThan(2);
  });

  it('still starts and ends at the crossing', () => {
    const pts = evenPoints(W, H, PAD, 240);
    expect(pts[0]!.x).toBeCloseTo(W / 2, 3);
    expect(pts[0]!.y).toBeCloseTo(H / 2, 3);
    expect(pts[240]!.x).toBeCloseTo(W / 2, 1);
    expect(pts[240]!.y).toBeCloseTo(H / 2, 1);
  });

  it('is halfway round at the moment the breath switches', () => {
    // At 4 s of 8 the orb must be back at the crossing, leaving the top loop.
    const pts = evenPoints(W, H, PAD, 240);
    const mid = pts[120]!;
    expect(mid.x).toBeCloseTo(W / 2, 0);
    expect(mid.y).toBeCloseTo(H / 2, 0);
  });
});
