import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, type ErrorBoundaryProps } from 'expo-router';

import { tr } from '@/i18n';
import { space, useTheme } from '@/theme';
import { PrimaryButton, TextButton } from './Buttons';
import Icon from './Icon';
import ScreenBackground from './ScreenBackground';

/**
 * What a screen shows if it crashes while drawing, instead of a blank or
 * closed app. Exported as `ErrorBoundary` from the route layouts. There is
 * always a way out (CLAUDE.md rule 5): try again, or go to Today. Nothing is
 * sent anywhere; the error stays on the phone.
 */
export default function ScreenError({ retry }: ErrorBoundaryProps) {
  const { c, t } = useTheme();
  return (
    <ScreenBackground>
      <View style={styles.wrap}>
        <Icon name="alert" size={40} color={c.amber} />
        <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary, textAlign: 'center' }]}>
          {tr('Something went wrong here')}
        </Text>
        <Text style={[t.body, { color: c.textSecondary, textAlign: 'center' }]}>
          {tr('Your settings and numbers are safe. Try again, or go back to Today.')}
        </Text>
        <View style={styles.actions}>
          <PrimaryButton label={tr('Try again')} onPress={() => void retry()} />
          <TextButton label={tr('Go to Today')} onPress={() => router.replace('/(tabs)/today')} />
        </View>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: space.xl },
  actions: { alignSelf: 'stretch', gap: space.sm, marginTop: space.md },
});
