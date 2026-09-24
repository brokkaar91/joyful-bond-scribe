import React, { useMemo } from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { FIG8_GRADIENT } from '@/theme/colors';
import { path as fig8Path, topOfUpperLoop } from './fig8';

/**
 * The logo mark (SPEC.md §0): the same 8, static, with the dot resting on top
 * of the upper loop. Ported from `mark()` in design/fig8.py.
 */
export default function Figure8Mark({
  size = 28,
  strokeWidth,
  id = 'mark',
}: {
  size?: number;
  strokeWidth?: number;
  /** Unique when more than one mark is on screen — SVG gradient ids are global. */
  id?: string;
}) {
  const h = size;
  const w = Math.round(size * 0.62);
  const sw = strokeWidth ?? Math.max(2.2, size / 9);
  const pad = sw / 2 + 0.5;
  const d = useMemo(() => fig8Path(w, h, pad), [w, h, pad]);
  const top = useMemo(() => topOfUpperLoop(w, h, pad), [w, h, pad]);
  const r = Math.max(2.2, size / 8);

  return (
    <Svg width={w} height={h} accessibilityRole="image" accessibilityLabel="Screenlimit">
      <Defs>
        <LinearGradient id={`g-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={FIG8_GRADIENT.from} />
          <Stop offset="1" stopColor={FIG8_GRADIENT.to} />
        </LinearGradient>
      </Defs>
      <Path d={d} fill="none" stroke={`url(#g-${id})`} strokeWidth={sw} strokeLinejoin="round" />
      <Circle
        cx={top.x}
        cy={top.y}
        r={r}
        fill="#FFFFFF"
        stroke={FIG8_GRADIENT.to}
        strokeWidth={Math.max(1.2, r / 2.2)}
      />
    </Svg>
  );
}
