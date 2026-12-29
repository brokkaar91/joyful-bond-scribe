import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { space, useTheme } from '@/theme';
import Icon, { type IconName } from './Icon';
import { Toggle } from './Primitives';
import { tr } from '@/i18n';

/**
 * One row of a v2 list card: an icon tile, a title with a detail line, and a
 * chevron, a value or a switch on the right. Put several in a GlassCard with
 * `padded={false}`; every row after the first draws its own divider.
 */
export default function ListRow({
  icon,
  iconColor,
  title,
  detail,
  value,
  onPress,
  toggle,
  switchOn,
  danger,
  first,
  leading,
}: {
  icon?: IconName;
  iconColor?: string;
  title: string;
  detail?: string;
  value?: string;
  onPress?: () => void;
  toggle?: { value: boolean; onChange: (v: boolean) => void };
  /** A switch next to a row that opens something itself. */
  switchOn?: { value: boolean; onChange: (v: boolean) => void };
  danger?: boolean;
  first?: boolean;
  /** Replaces the icon tile, e.g. an AppIcon. */
  leading?: React.ReactNode;
}) {
  const { c, t } = useTheme();
  const color = danger ? c.amber : c.textPrimary;

  const body = (
    <>
      {leading ??
        (icon ? (
          <View style={[styles.tile, { backgroundColor: danger ? c.amberTint : c.accentTint }]}>
            <Icon name={icon} size={20} color={iconColor ?? (danger ? c.amber : c.link)} />
          </View>
        ) : null)}
      <View style={styles.text}>
        <Text style={[t.heading, { color }]}>{title}</Text>
        {detail ? <Text style={[t.caption, { color: c.textSecondary }]}>{detail}</Text> : null}
      </View>
      {value ? <Text style={[t.caption, { fontFamily: t.label?.fontFamily, color: c.link }]}>{value}</Text> : null}
      {toggle ? <Toggle value={toggle.value} onChange={toggle.onChange} label={title} /> : null}
      {onPress && !toggle && !switchOn ? <Icon name="chev" size={18} color={c.textSecondary} /> : null}
    </>
  );

  const style = [styles.row, !first && { borderTopWidth: 2, borderTopColor: c.hairline }];
  if (onPress && switchOn) {
    return (
      <View style={[...style, { gap: space.md }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={detail ? tr('{title}. {detail}', { title, detail }) : title}
          onPress={onPress}
          style={({ pressed }) => [styles.open, { opacity: pressed ? 0.7 : 1 }]}
        >
          {body}
        </Pressable>
        <Toggle value={switchOn.value} onChange={switchOn.onChange} label={title} />
      </View>
    );
  }
  if (onPress && !toggle) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={detail ? tr('{title}. {detail}', { title, detail }) : title}
        onPress={onPress}
        style={({ pressed }) => [...style, { opacity: pressed ? 0.7 : 1 }]}
      >
        {body}
      </Pressable>
    );
  }
  return <View style={style}>{body}</View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingVertical: space.sm },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 },
  tile: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
});
