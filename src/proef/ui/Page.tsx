import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, PrimaryButton } from '@/components';
import { tr } from '@/i18n';
import { MIN_TOUCH, space, useTheme } from '@/theme';

import Glow from './Glow';
import { Quiet } from './Rows';

/** One page of the first minute: a question, and the button always in view. */
export default function Page({
  dot,
  title,
  text,
  button,
  disabled = false,
  onNext,
  quiet,
  onQuiet,
  onBack,
  above,
  children,
}: {
  /** Which of the three questions this is. */
  dot?: 0 | 1 | 2;
  title: string;
  text?: string | undefined;
  button: string;
  disabled?: boolean;
  onNext: () => void;
  quiet?: string;
  onQuiet?: () => void;
  onBack: () => void;
  /** Always in view, right above the button. */
  above?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Glow>
      <View style={[styles.bar, { paddingTop: insets.top + space.xs }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Back')} onPress={onBack} style={styles.back}>
          <Icon name="back" size={24} color={c.textPrimary} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.page}>
        <Text accessibilityRole="header" style={[t.display, { color: c.textPrimary }]}>{title}</Text>
        {text ? <Text style={[t.body, { color: c.textSecondary }]}>{text}</Text> : null}
        <View style={styles.middle}>{children}</View>
      </ScrollView>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: insets.bottom + space.sm, gap: space.xs }}>
        {dot !== undefined ? (
          <View style={styles.dots} importantForAccessibility="no-hide-descendants">
            {[0, 1, 2].map((q) => (
              <View key={q} style={[styles.dot, q === dot && { width: 22, backgroundColor: c.accent }]} />
            ))}
          </View>
        ) : null}
        {above}
        <PrimaryButton label={button} disabled={disabled} onPress={onNext} />
        {quiet && onQuiet ? <Quiet label={quiet} onPress={onQuiet} /> : <View style={{ height: space.sm }} />}
      </View>
    </Glow>
  );
}

export function Private({ text }: { text: string }) {
  const { c, t } = useTheme();
  return (
    <View style={styles.private}>
      <View style={{ flexShrink: 0 }}>
        <Icon name="lock" size={16} color={c.textSecondary} />
      </View>
      <Text style={[t.caption, { flexShrink: 1, fontSize: 14, color: c.textSecondary }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.base, gap: space.sm },
  middle: { flexGrow: 1, justifyContent: 'center', gap: space.lg, paddingVertical: space.base },
  bar: { paddingHorizontal: space.sm },
  back: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7, paddingVertical: space.md },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.25)' },
  private: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
});
