export type RingSegment = { from: number; to: number; color: string };

/**
 * A night window comes in as two parts (its evening up to 24, its morning from
 * 0). Drawn with round ends those would show a notch at midnight, so parts of
 * one colour that meet there are joined into one arc running past 24.
 */
export function joinAtMidnight(segments: RingSegment[]): RingSegment[] {
  const out = segments.map((s) => ({ ...s }));
  for (const late of out) {
    if (late.to !== 24) continue;
    const early = out.find((s) => s !== late && s.from === 0 && s.color === late.color && s.to > 0);
    if (!early) continue;
    late.to = 24 + early.to;
    early.to = early.from; // emptied; filtered below
  }
  return out.filter((s) => s.to > s.from);
}
