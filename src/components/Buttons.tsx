import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { MIN_TOUCH, space, useTheme } from '@/theme';
import Icon, { type IconName } from './Icon';
import { tr } from '@/i18n';

/** Every button; the pause screen keeps this much room for each choice. */
export const BUTTON_HEIGHT = 56;

type Base = Omit<PressableProps, 'style'> & { label: string; style?: ViewStyle };

/** Primary button: the 135° emerald → sky gradient, dark label. */
export function PrimaryButton({ label, style, disabled, icon, ...rest }: Base & { icon?: IconName }) {
  const { c, t } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        style,
        { opacity: disabled ? 0.45 : pressed ? 0.88 : 1 },
      ]}
      {...rest}
    >
      {/* In a layer of its own: Android takes a percentage of the button without its padding, so the
          gradient ended 48 dp early and the label looked off centre (Geoff, 2026-12-25). */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="btn-primary" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={c.gradientFrom} />
              <Stop offset="1" stopColor={c.gradientTo} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" rx={18} fill="url(#btn-primary)" />
        </Svg>
      </View>
      {/* Wrapped so the icon always paints above the gradient, on every platform. */}
      {icon ? (
        <View style={styles.icon}>
          <Icon name={icon} size={20} color={c.textOnAccent} strokeWidth={2.2} />
        </View>
      ) : null}
      <Text style={[t.button, styles.label, { fontSize: 17, lineHeight: 23, color: c.textOnAccent }]}>{label}</Text>
    </Pressable>
  );
}

/** Secondary button: glass fill, light label. */
export function GlassButton({ label, style, disabled, ...rest }: Base) {
  const { c, t } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: c.glass,
          borderWidth: 1,
          borderColor: c.glassBorder,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        },
        style,
      ]}
      {...rest}
    >
      <Text style={[t.button, styles.label, { color: c.textPrimary }]}>{label}</Text>
    </Pressable>
  );
}

/** The purple button: "Done for today", the third choice on a pause (Geoff, 2026-12-24). */
export function VioletButton({ label, style, disabled, ...rest }: Base) {
  const { c, t } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: c.violetButton, borderWidth: 1, borderColor: c.violetButtonBorder, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        style,
      ]}
      {...rest}
    >
      <Text style={[t.button, styles.label, { color: c.textPrimary }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * Hold-to-confirm button. Used where opening should cost a deliberate moment:
 * "Open anyway · hold 3 s" (P2) and the intention confirm (P5). Releasing
 * early cancels; nothing is ever locked shut.
 */
export function HoldButton({
  label,
  seconds,
  onConfirm,
  variant = 'glass',
  style,
  disabled,
}: {
  label: string;
  seconds: number;
  onConfirm: () => void;
  variant?: 'glass' | 'primary';
  style?: ViewStyle;
  disabled?: boolean;
}) {
  const { c, t } = useTheme();
  const [held, setHeld] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setHeld(0);
  };

  useEffect(() => stop, []);

  const start = () => {
    if (disabled) return;
    // A second press-in before the first press-out must not leave a timer behind.
    if (timer.current) clearInterval(timer.current);
    const total = seconds * 1000;
    // The clock, not the number of ticks: on a slow phone those come late, and three seconds took ten.
    const from = Date.now();
    timer.current = setInterval(() => {
      const elapsed = Date.now() - from;
      setHeld(Math.min(1, elapsed / total));
      if (elapsed >= total) {
        stop();
        onConfirm();
      }
    }, 50);
  };

  const isPrimary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr('{label}. Hold for {seconds} seconds.', { label, seconds })}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPressIn={start}
      onPressOut={stop}
      style={[
        styles.btn,
        {
          overflow: 'hidden',
          backgroundColor: isPrimary ? c.gradientFrom : c.glass,
          borderWidth: 1,
          borderColor: isPrimary ? 'transparent' : c.glassBorder,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {/* A layer of its own, for the same reason as in PrimaryButton: else it stops before the end. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={{ height: '100%', backgroundColor: c.tint, width: `${held * 100}%` }} />
      </View>
      <Text style={[t.button, styles.label, { color: isPrimary ? c.textOnAccent : c.textPrimary }]}>{label}</Text>
    </Pressable>
  );
}

/** A plain text link, used for "Skip", "Not now", "Never mind". */
export function TextButton({ label, style, ...rest }: Base) {
  const { c, t } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.textBtn, style]}
      {...rest}
    >
      <Text style={[t.bodyMedium, styles.label, { color: c.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: BUTTON_HEIGHT,
    borderRadius: 18,
    flexDirection: 'row',
    // No \`gap\` here: Android's layout engine counts the absolutely placed
    // gradient behind the label as a child and adds the gap for it too, which
    // pushed every label a few pixels off centre. The icon gets a margin.
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
  },
  // Centred on both axes, also when a long (Dutch) label wraps to two lines.
  icon: { marginRight: space.sm },
  label: { flexShrink: 1, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  textBtn: {
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.base,
  },
});
