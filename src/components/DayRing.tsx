import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Text as SvgText } from 'react-native-svg';

import { useTheme } from '@/theme';

import { joinAtMidnight, type RingSegment } from '@/lib/dayRing';

export type { RingSegment };

const SIZE = 200;
const C = 100;
const R = 76;
const STROKE = 14;
const CIRC = 2 * Math.PI * R;
const PER_HOUR = CIRC / 24;

/**
 * The 24 hours as a ring, in the app's own style (Geoff, 2026-10-13: "gewoon
 * design zoals de rest van de app"): a quiet track, each block a rounded arc in
 * its colour, a small dot for now, and the hours covered in the middle.
 * Midnight is at the top.
 */
export default function DayRing({
  segments,
  nowHour,
  centerTop,
  centerBottom,
  label,
  size = 168,
  compact = false,
}: {
  segments: RingSegment[];
  /** Hours from midnight, with minutes as a fraction. */
  nowHour: number;
  centerTop: string;
  centerBottom: string;
  label: string;
  size?: number;
  /** No dot for now and no hour labels: a small ring in a summary card. */
  compact?: boolean;
}) {
  const { c, t } = useTheme();
  const nowAngle = ((nowHour / 24) * 360 - 90) * (Math.PI / 180);
  return (
    <View accessible={label.length > 0} accessibilityLabel={label || undefined} style={{ width: size, height: size }}>
      <View importantForAccessibility="no-hide-descendants">
        <Svg width={size} height={size} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <Circle cx={C} cy={C} r={R} fill="none" stroke={c.track} strokeWidth={STROKE} />
          {joinAtMidnight(segments).map((s, i) => {
            // Round ends stick out by half the stroke on each side, plus a hair of air between blocks.
            const len = Math.max(0.5, (s.to - s.from) * PER_HOUR - STROKE - 2);
            return (
              <G key={i} rotation={s.from * 15 - 90} origin={`${C}, ${C}`}>
                <G rotation={((STROKE / 2 + 1) / CIRC) * 360} origin={`${C}, ${C}`}>
                  <Circle
                    cx={C}
                    cy={C}
                    r={R}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={STROKE}
                    strokeLinecap="round"
                    strokeDasharray={`${len} ${CIRC}`}
                  />
                </G>
              </G>
            );
          })}
          {compact ? null : (
            <>
              <Circle cx={C + R * Math.cos(nowAngle)} cy={C + R * Math.sin(nowAngle)} r={6} fill={c.textPrimary} stroke={c.bg} strokeWidth={3} />
              <SvgText x={C} y={10} textAnchor="middle" fontSize={10} fill={c.textMuted}>00</SvgText>
              <SvgText x={196} y={104} textAnchor="end" fontSize={10} fill={c.textMuted}>06</SvgText>
              <SvgText x={C} y={198} textAnchor="middle" fontSize={10} fill={c.textMuted}>12</SvgText>
              <SvgText x={4} y={104} textAnchor="start" fontSize={10} fill={c.textMuted}>18</SvgText>
            </>
          )}
        </Svg>
        <View style={styles.center} pointerEvents="none">
          <Text style={[t.title, { fontSize: compact ? 24 : 30, lineHeight: compact ? 28 : 34, color: c.textPrimary }]}>{centerTop}</Text>
          {centerBottom ? <Text style={[t.caption, { color: c.textSecondary }]}>{centerBottom}</Text> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
});
