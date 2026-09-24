import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { MIN_TOUCH, radius, space, useTheme } from '@/theme';

/** Small rounded label: activity, need, warning. */
export function Chip({
  label,
  tone = 'neutral',
  style,
}: {
  label: string;
  tone?: 'neutral' | 'tint' | 'warning';
  style?: ViewStyle;
}) {
  const { c, t } = useTheme();
  const bg = tone === 'warning' ? c.amberTint : tone === 'tint' ? c.accentTint : c.glass;
  const fg = tone === 'warning' ? c.amber : tone === 'tint' ? c.accent : c.textSecondary;
  return (
    <View style={[styles.chip, { backgroundColor: bg }, style]}>
      <Text style={[t.caption, { color: fg }]}>{label}</Text>
    </View>
  );
}

/** Selectable pill, e.g. the budget chips in O4 and the 5/10/15 tiles in P5. */
export function SelectPill({
  label,
  tag,
  selected,
  onPress,
  style,
}: {
  label: string;
  tag?: string;
  selected: boolean;
  onPress: () => void;
  style?: ViewStyle;
}) {
  const { c, t } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={tag ? `${label}, ${tag}` : label}
      onPress={onPress}
      style={[
        styles.selectPill,
        {
          backgroundColor: selected ? c.textPrimary : c.glass,
          borderColor: selected ? 'transparent' : c.glassBorder,
        },
        style,
      ]}
    >
      <Text style={[t.bodyMedium, { color: selected ? c.textOnAccent : c.textPrimary }]}>
        {label}
      </Text>
      {tag ? (
        <Text style={[t.caption, { color: selected ? 'rgba(4,18,26,0.7)' : c.textMuted }]}>
          {tag}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Multi-select tile, used for goals (O1), needs (P3) and reaches (N2). */
export function Tile({
  label,
  sublabel,
  selected,
  onPress,
  style,
}: {
  label: string;
  sublabel?: string;
  selected: boolean;
  onPress: () => void;
  style?: ViewStyle;
}) {
  const { c, t } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.tile,
        {
          backgroundColor: selected ? c.accentTint : c.glass,
          borderColor: selected ? c.accent : c.glassBorder,
        },
        style,
      ]}
    >
      <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{label}</Text>
      {sublabel ? <Text style={[t.caption, { color: c.textMuted }]}>{sublabel}</Text> : null}
    </Pressable>
  );
}

/** Segmented control: Today / Week / Month, Gentle / Balanced / Strict. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  style?: ViewStyle;
}) {
  const { c, t } = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: c.glass, borderColor: c.glassBorder }, style]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.label}
            onPress={() => onChange(o.value)}
            style={[styles.segment, on && { backgroundColor: c.textPrimary }]}
          >
            <Text style={[t.button, { fontSize: 15, color: on ? c.textOnAccent : c.textSecondary }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** On/off switch for the module list (A5) and settings (A4). */
export function Toggle({
  value,
  onChange,
  label,
  disabled,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: !!disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={8}
      onPress={() => onChange(!value)}
      style={[
        styles.toggle,
        {
          backgroundColor: value ? c.accent : 'rgba(255,255,255,0.18)',
          alignItems: value ? 'flex-end' : 'flex-start',
          opacity: disabled ? 0.4 : 1,
        },
      ]}
    >
      <View style={styles.knob} />
    </Pressable>
  );
}

/** Progress ring, used for the budget hero (A1) and the path phases (A3). */
export function ProgressRing({
  size = 120,
  stroke = 12,
  progress,
  color,
  trackColor,
  id = 'ring',
  children,
}: {
  size?: number;
  stroke?: number;
  /** 0..1; values above 1 are clamped so an over-budget ring reads as full. */
  progress: number;
  color?: string;
  trackColor?: string;
  id?: string;
  children?: React.ReactNode;
}) {
  const { c } = useTheme();
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`ring-${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={color ?? c.gradientFrom} />
            <Stop offset="1" stopColor={color ?? c.gradientTo} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={trackColor ?? c.track}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`url(#ring-${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - p)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  selectPill: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tile: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: space.base,
    paddingVertical: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    justifyContent: 'center',
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: 18,
    borderWidth: 1,
    padding: 4,
  },
  segment: {
    flex: 1,
    minHeight: MIN_TOUCH,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggle: {
    width: 52,
    height: 32,
    borderRadius: radius.pill,
    padding: 3,
    justifyContent: 'center',
  },
  knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF' },
});
