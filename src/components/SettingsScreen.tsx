import React, { useCallback } from 'react';
import { Alert, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MIN_TOUCH, space, useTheme } from '@/theme';
import { PrimaryButton } from './Buttons';
import HelpButton from './HelpButton';
import Icon from './Icon';
import type { HelpSpot } from '@/data/manual';
import ScreenBackground from './ScreenBackground';
import { tr } from '@/i18n';

/**
 * The shared frame of a settings sub-screen (v2): a round back button, a big
 * title with an optional switch beside it, the body, and a save button.
 */
export default function SettingsScreen({
  backLabel = tr('Back'),
  title,
  subtitle,
  children,
  saveLabel,
  onSave,
  unsaved = false,
  saveAndLeave = onSave,
  headerRight,
  help,
}: {
  backLabel?: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  saveLabel?: string;
  onSave?: () => void;
  /** Something was changed and not saved yet: going back asks first. */
  unsaved?: boolean;
  /** What "Save" does in that question, when the save button itself stays on the screen. */
  saveAndLeave?: () => void;
  /** Shown to the right of the title, e.g. a module's master switch. */
  headerRight?: React.ReactNode;
  /** A (?) at the top right that explains this screen from the manual. */
  help?: HelpSpot;
}) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today'));

  function askToSave() {
    Alert.alert(tr('Save your changes?'), undefined, [
      { text: tr('Don’t save'), style: 'destructive', onPress: leave },
      { text: tr('Save'), onPress: saveAndLeave },
    ], { cancelable: true });
  }

  // Android's own back gesture goes the same way as the arrow.
  useFocusEffect(
    useCallback(() => {
      if (!unsaved) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        askToSave();
        return true;
      });
      return () => sub.remove();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [unsaved, saveAndLeave]),
  );

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.xl },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('Back to {screen}', { screen: backLabel })}
            onPress={unsaved ? askToSave : leave}
            style={[styles.back, { backgroundColor: c.glass, borderColor: c.glassBorder }]}
          >
            <Icon name="back" size={20} color={c.textPrimary} strokeWidth={2} />
          </Pressable>
          {help ? <HelpButton spot={help} /> : null}
        </View>

        <View style={styles.titleRow}>
          <Text accessibilityRole="header" style={[t.title, { flex: 1, fontSize: 30, lineHeight: 34, color: c.textPrimary }]}>
            {title}
          </Text>
          {headerRight}
        </View>
        {subtitle ? (
          <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>{subtitle}</Text>
        ) : null}

        <View style={styles.body}>{children}</View>

        {saveLabel && onSave ? <PrimaryButton label={saveLabel} onPress={onSave} /> : null}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.md },
  back: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  body: { gap: space.base, marginVertical: space.sm },
});
