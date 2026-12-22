import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, Toggle } from '@/components';
import { MIN_TOUCH, space, useTheme } from '@/theme';

import { GROUP, RAISED } from './colors';

/** A card with rows, a thin line between them. `glass` is the look of the screens of version Regels. */
export function Group({ children, glass = false }: { children: React.ReactNode; glass?: boolean }) {
  const { c } = useTheme();
  const rows = React.Children.toArray(children);
  return (
    <View style={[styles.group, glass && { backgroundColor: c.glass, borderWidth: 1, borderColor: c.glassBorder }]}>
      {rows.map((row, i) => (
        <View key={i}>
          {i > 0 ? <View style={styles.line} /> : null}
          {row}
        </View>
      ))}
    </View>
  );
}

export function GroupLabel({ children }: { children: string }) {
  const { c, t } = useTheme();
  return <Text accessibilityRole="header" style={[t.bodyMedium, styles.label, { color: c.textSecondary }]}>{children}</Text>;
}

export function Row({
  title,
  detail,
  value,
  valueColor,
  titleColor,
  leading,
  trailing,
  chevron = false,
  onPress,
  selected,
}: {
  title: string;
  detail?: string;
  value?: string;
  valueColor?: string;
  titleColor?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  chevron?: boolean;
  onPress?: () => void;
  selected?: boolean;
}) {
  const { c, t } = useTheme();
  const body = (
    <>
      {leading}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={2} style={[t.heading, { lineHeight: 20, color: titleColor ?? c.textPrimary }]}>{title}</Text>
        {detail ? <Text style={[t.body, styles.detail, { color: c.textSecondary }]}>{detail}</Text> : null}
      </View>
      {value ? <Text style={[t.body, { lineHeight: 20, color: valueColor ?? c.textSecondary }]}>{value}</Text> : null}
      {trailing}
      {chevron ? <Icon name="chev" size={18} color={c.textMuted} /> : null}
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, detail, value].filter(Boolean).join(', ')}
      {...(selected !== undefined ? { accessibilityState: { selected } } : {})}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: 'rgba(255,255,255,0.05)' }]}
    >
      {body}
    </Pressable>
  );
}

/** A row with a switch. With `onPress` the text itself opens something else. */
export function SwitchRow({
  title,
  detail,
  value,
  onChange,
  onPress,
  leading,
}: {
  title: string;
  detail?: string;
  value: boolean;
  onChange: (on: boolean) => void;
  onPress?: () => void;
  leading?: React.ReactNode;
}) {
  const { c, t } = useTheme();
  const words = (
    <>
      {leading}
      <View style={{ flex: 1 }}>
        <Text style={[t.heading, { lineHeight: 20, color: c.textPrimary }]}>{title}</Text>
        {detail ? <Text style={[t.body, styles.detail, { color: c.textSecondary }]}>{detail}</Text> : null}
      </View>
    </>
  );
  return (
    <View style={styles.row}>
      <Pressable
        {...(onPress ? { accessibilityRole: 'button' as const, accessibilityLabel: [title, detail].filter(Boolean).join(', ') } : { accessible: false })}
        onPress={onPress ?? (() => onChange(!value))}
        style={styles.words}
      >
        {words}
      </Pressable>
      <Toggle value={value} onChange={onChange} label={title} />
    </View>
  );
}

/** A time of day with − and +, half an hour at a time. */
export function TimeRow({ title, value, onStep, earlier, later }: { title: string; value: string; onStep: (d: 1 | -1) => void; earlier: string; later: string }) {
  const { c, t } = useTheme();
  const button = (d: 1 | -1) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${d < 0 ? earlier : later}`}
      accessibilityValue={{ text: value }}
      onPress={() => onStep(d)}
      style={({ pressed }) => [styles.step, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Text style={[t.button, { fontSize: 22, lineHeight: 26, color: c.textPrimary }]}>{d < 0 ? '−' : '+'}</Text>
    </Pressable>
  );
  return (
    <View style={styles.row}>
      <Text style={[t.heading, { flex: 1, lineHeight: 20, color: c.textPrimary }]}>{title}</Text>
      {button(-1)}
      <Text style={[t.heading, styles.time, { color: c.textPrimary }]}>{value}</Text>
      {button(1)}
    </View>
  );
}

/** A quiet line of text you can tap, at the end of a sheet. */
export function Quiet({ label, onPress, color }: { label: string; onPress: () => void; color?: string }) {
  const { c, t } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.quiet, { opacity: pressed ? 0.6 : 1 }]}>
      <Text style={[t.button, { fontSize: 15, textAlign: 'center', color: color ?? c.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: GROUP, borderRadius: 22, overflow: 'hidden' },
  line: { height: 1, marginLeft: 14, backgroundColor: 'rgba(255,255,255,0.09)' },
  label: { fontSize: 15, lineHeight: 20, marginTop: space.xs, marginBottom: -space.xs, marginLeft: space.xs },
  row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: 14, paddingVertical: 7 },
  detail: { fontSize: 14, lineHeight: 18 },
  words: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.md },
  step: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: RAISED },
  time: { minWidth: 52, textAlign: 'center', fontVariant: ['tabular-nums'] },
  quiet: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.base },
});
