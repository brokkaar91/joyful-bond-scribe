import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';

import { useTheme } from '@/theme';

export type RingSegment = { from: number; to: number; color: string };

const SIZE = 200;
const R = 70;
const STROKE = 22;
const CIRC = 2 * Math.PI * R;

/**
 * The 24 hours as a ring (Geoff, 2026-10-13: design CV3): midnight on top, each
 * block an arc in its own colour, a white hand for now, and how much of the day
 * is covered in the middle.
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
  /** No hand and no hour labels: a small ring in a summary card. */
  compact?: boolean;
}) {
  const { c, t } = useTheme();
  const per = CIRC / 24;
  return (
    <View accessible={label.length > 0} accessibilityLabel={label || undefined} style={{ width: size, height: size }}>
      <View importantForAccessibility="no-hide-descendants">
        <Svg width={size} height={size} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <Circle cx={100} cy={100} r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={STROKE} />
          <G rotation={-90} origin="100, 100">
            {segments.map((s, i) => {
              const len = Math.max(0, (s.to - s.from) * per);
              return (
                <Circle
                  key={i}
                  cx={100}
                  cy={100}
                  r={R}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={STROKE}
                  strokeDasharray={`${len} ${CIRC - len}`}
                  strokeDashoffset={-s.from * per}
                />
              );
            })}
          </G>
          {compact ? null : (
            <>
              <G rotation={(nowHour / 24) * 360} origin="100, 100">
                <Line x1={100} y1={14} x2={100} y2={40} stroke={c.textPrimary} strokeWidth={3} strokeLinecap="round" />
              </G>
              <SvgText x={100} y={12} textAnchor="middle" fontSize={10} fill={c.textMuted}>00</SvgText>
              <SvgText x={193} y={104} textAnchor="end" fontSize={10} fill={c.textMuted}>06</SvgText>
              <SvgText x={100} y={196} textAnchor="middle" fontSize={10} fill={c.textMuted}>12</SvgText>
              <SvgText x={7} y={104} textAnchor="start" fontSize={10} fill={c.textMuted}>18</SvgText>
            </>
          )}
        </Svg>
        <View style={styles.center} pointerEvents="none">
          <Text style={[t.title, { fontSize: compact ? 24 : 32, lineHeight: compact ? 28 : 36, color: c.textPrimary }]}>{centerTop}</Text>
          <Text style={[t.caption, { fontSize: 12, color: c.textSecondary }]}>{centerBottom}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
});
