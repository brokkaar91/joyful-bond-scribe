import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, thud } from '@/components';
import { tr } from '@/i18n';
import { OWN_STEPS, stepThrough } from '@/lib/deal';
import { space, useTheme } from '@/theme';

import { minutesWord } from './words';

/** − and + with what it is between them, as large as a thumb. */
export function Stepper({ value, less, more, noLess = false, noMore = false, label }: { value: string; less: () => void; more: () => void; noLess?: boolean; noMore?: boolean; /** What it is about, for TalkBack. */ label: string }) {
  const { c, t } = useTheme();
  const button = (icon: 'minus' | 'plus', name: string, off: boolean, press: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ disabled: off }}
      disabled={off}
      onPress={() => {
        thud();
        press();
      }}
      style={({ pressed }) => [styles.button, { backgroundColor: off ? c.tint : c.lime, borderColor: off ? c.glassBorder : c.ink, borderBottomColor: off ? c.glassBorder : c.limeEdge, borderBottomWidth: pressed ? 3 : 6, marginTop: pressed ? 3 : 0, opacity: off ? 0.5 : 1 }]}
    >
      <Icon name={icon} size={24} color={c.textOnAccent} strokeWidth={3} />
    </Pressable>
  );
  return (
    <View accessibilityLabel={`${label}: ${value}`} style={styles.stepper}>
      {button('minus', tr('Less'), noLess, less)}
      <Text accessibilityLiveRegion="polite" numberOfLines={2} adjustsFontSizeToFit style={[t.title, { flex: 1, textAlign: 'center', fontSize: 28, lineHeight: 34, color: c.textPrimary }]}>{value}</Text>
      {button('plus', tr('More'), noMore, more)}
    </View>
  );
}

/** An app's own maximum: from closed, through the minutes, to none. */
export function OwnStepper({ value, total, first, onChange }: { value: number | null; total: number | null; first: number; onChange: (value: number | null) => void }) {
  const steps = OWN_STEPS.filter((s) => total === null || s < total);
  const last = steps[steps.length - 1]!;
  return (
    <Stepper
      label={tr('A limit of its own')}
      value={value === null ? tr('No limit') : value === 0 ? tr('Stays closed') : minutesWord(value)}
      noLess={value === 0}
      noMore={value === null}
      less={() => onChange(value === null ? Math.min(first, last) : stepThrough(steps, value, false))}
      more={() => value !== null && onChange(value >= last ? null : stepThrough(steps, value, true))}
    />
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68 },
  button: { width: 60, height: 60, borderRadius: 20, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
});
