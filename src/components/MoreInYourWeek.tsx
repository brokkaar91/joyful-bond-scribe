import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import { PrimaryButton } from './Buttons';
import { ThingTile } from './Play';

/**
 * Under the week of someone with a free app and more apps that rest: Premium
 * shows them all together (Geoff, 2026-12-25).
 */
export default function MoreInYourWeek({ text }: { text: string }) {
  const { c, t } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>
      <ThingTile name="week" tone="gold" size={54} />
      <Text style={[t.title, { fontSize: 22, lineHeight: 27, color: c.textPrimary, textAlign: 'center' }]}>{tr('All your apps in one week')}</Text>
      <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary, textAlign: 'center' }]}>{text}</Text>
      <PrimaryButton
        style={{ alignSelf: 'stretch' }}
        label={tr('See Premium')}
        onPress={() => router.push({ pathname: '/paywall', params: { source: 'feature', feature: 'apps' } })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.lg, borderRadius: 24, borderWidth: 2, borderBottomWidth: 5, gap: space.md, alignItems: 'center' },
});
