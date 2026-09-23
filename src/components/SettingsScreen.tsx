import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MIN_TOUCH, space, useTheme } from '@/theme';
import { PrimaryButton } from './Buttons';
import ScreenBackground from './ScreenBackground';

/** The shared frame of a settings sub-screen: back link, title, body, save. */
export default function SettingsScreen({
  backLabel = 'Back',
  title,
  subtitle,
  children,
  saveLabel,
  onSave,
}: {
  backLabel?: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  saveLabel?: string;
  onSave?: () => void;
}) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.xl },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Back to ${backLabel}`}
          onPress={() => router.back()}
          style={styles.back}
        >
          <Text style={[t.bodyMedium, { color: c.textSecondary }]}>‹ {backLabel}</Text>
        </Pressable>

        <Text style={[t.title, { color: c.textPrimary }]}>{title}</Text>
        {subtitle ? <Text style={[t.body, { color: c.textSecondary }]}>{subtitle}</Text> : null}

        <View style={styles.body}>{children}</View>

        {saveLabel && onSave ? <PrimaryButton label={saveLabel} onPress={onSave} /> : null}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.base, gap: space.md },
  back: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  body: { gap: space.base, marginVertical: space.sm },
});
