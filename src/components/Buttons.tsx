import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type PressableProps, type ViewStyle } from 'react-native';

import { MIN_TOUCH, space, useTheme } from '@/theme';
import Icon, { type IconName } from './Icon';
import { tr } from '@/i18n';

/** Every button; the pause screen keeps this much room for each choice. */
export const BUTTON_HEIGHT = 58;
/** How far a button stands up, and goes down under a thumb. */
const EDGE = 5;

type Base = Omit<PressableProps, 'style' | 'children'> & { label: string; style?: ViewStyle };
type Look = { fill: string; line: string; edge: string; text: string; shine?: string };

/**
 * A button you can push in: it stands on an edge, and goes down with your thumb.
 * `style` places it; what is inside keeps its own room.
 */
function Raised({ look, style, disabled, children, a11y, twoLines = false, ...rest }: Omit<PressableProps, 'style' | 'children'> & { look: Look; style?: ViewStyle; children: React.ReactNode; a11y: string; twoLines?: boolean }) {
  const { paddingHorizontal, ...place } = (StyleSheet.flatten(style) ?? {}) as ViewStyle;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={{ disabled: !!disabled }} disabled={disabled} style={[styles.raised, { backgroundColor: look.edge, opacity: disabled ? 0.45 : 1 }, place]} {...rest}>
      {({ pressed }) => (
        <View
          style={[
            styles.face,
            twoLines && styles.twoLines,
            paddingHorizontal === undefined ? null : { paddingHorizontal },
            { backgroundColor: look.fill, borderColor: look.line, transform: [{ translateY: pressed ? EDGE - 1 : 0 }] },
          ]}
        >
          {look.shine ? <View pointerEvents="none" style={[styles.shine, { backgroundColor: look.shine }]} /> : null}
          {children}
        </View>
      )}
    </Pressable>
  );
}

/** The first choice on a screen: lime, with the outline of the turtle. */
export function PrimaryButton({ label, style, icon, detail, badge, ...rest }: Base & { icon?: IconName; /** A second, smaller line in it. */ detail?: string; /** Small, on the right: what it earns. */ badge?: React.ReactNode }) {
  const { c, t } = useTheme();
  return (
    <Raised look={{ fill: c.lime, line: c.ink, edge: c.limeEdge, text: c.textOnAccent, shine: 'rgba(255,255,255,0.55)' }} style={style} a11y={detail ? `${label}. ${detail}` : label} twoLines={!!detail} {...rest}>
      {icon ? (
        <View style={styles.icon}>
          <Icon name={icon} size={21} color={c.textOnAccent} strokeWidth={2.4} />
        </View>
      ) : null}
      {detail ? (
        <View style={styles.lines}>
          <Text style={[t.button, { fontSize: 18, lineHeight: 23, color: c.textOnAccent }]}>{label}</Text>
          <Text numberOfLines={2} style={[t.bodyMedium, { fontSize: 14, lineHeight: 18, color: c.textOnAccent }]}>{detail}</Text>
        </View>
      ) : (
        <Text style={[t.button, styles.label, { fontSize: 19, lineHeight: 25, color: c.textOnAccent }]}>{label}</Text>
      )}
      {badge ? <View style={styles.badge}>{badge}</View> : null}
    </Raised>
  );
}

/** The second choice: a white one. */
export function GlassButton({ label, style, ...rest }: Base) {
  const { c, t } = useTheme();
  return (
    <Raised look={{ fill: c.glass, line: c.glassBorder, edge: c.edge, text: c.textPrimary }} style={style} a11y={label} {...rest}>
      <Text style={[t.button, styles.label, { color: c.textPrimary }]}>{label}</Text>
    </Raised>
  );
}

/** "Done for today", the third choice on a pause (Geoff, 2026-12-24): the color of the evening. */
export function VioletButton({ label, style, ...rest }: Base) {
  const { c, t } = useTheme();
  return (
    <Raised look={{ fill: c.violetButton, line: c.violetButtonBorder, edge: c.violetButtonBorder, text: c.skyText }} style={style} a11y={label} {...rest}>
      <Text style={[t.button, styles.label, { color: c.skyText }]}>{label}</Text>
    </Raised>
  );
}

/**
 * Hold-to-confirm button. Used where opening should cost a deliberate moment.
 * Releasing early cancels; nothing is ever locked shut.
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
    <Raised
      look={isPrimary ? { fill: c.lime, line: c.ink, edge: c.limeEdge, text: c.textOnAccent } : { fill: c.glass, line: c.glassBorder, edge: c.edge, text: c.textPrimary }}
      style={style}
      disabled={disabled}
      a11y={tr('{label}. Hold for {seconds} seconds.', { label, seconds })}
      onPressIn={start}
      onPressOut={stop}
    >
      <View style={[StyleSheet.absoluteFill, styles.holding]} pointerEvents="none">
        <View style={{ height: '100%', backgroundColor: isPrimary ? 'rgba(255,255,255,0.55)' : c.accentTint, width: `${held * 100}%` }} />
      </View>
      <Text style={[t.button, styles.label, { color: isPrimary ? c.textOnAccent : c.textPrimary }]}>{label}</Text>
    </Raised>
  );
}

/** A plain text link, used for "Skip", "Not now", "Never mind". */
export function TextButton({ label, style, ...rest }: Base) {
  const { c, t } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.textBtn, style, { opacity: pressed ? 0.6 : 1 }]} {...rest}>
      <Text style={[t.bodyMedium, styles.label, { color: c.link }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  raised: { borderRadius: 20, paddingBottom: EDGE },
  face: { minHeight: BUTTON_HEIGHT - EDGE, borderRadius: 20, borderWidth: 2.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg, paddingVertical: 5 },
  shine: { position: 'absolute', top: 4, left: 14, right: 14, height: 4, borderRadius: 2 },
  holding: { overflow: 'hidden', borderRadius: 17 },
  twoLines: { minHeight: BUTTON_HEIGHT + 4, justifyContent: 'flex-start', paddingHorizontal: space.base, paddingTop: 9, paddingBottom: 7 },
  lines: { flex: 1, marginLeft: 4 },
  icon: { marginRight: space.sm },
  badge: { marginLeft: space.sm },
  // Centred on both axes, also when a long (Dutch) label wraps to two lines.
  label: { flexShrink: 1, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  textBtn: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.base },
});
