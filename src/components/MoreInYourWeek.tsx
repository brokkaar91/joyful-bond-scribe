import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import { PrimaryButton } from './Buttons';
import Icon from './Icon';

/**
 * Under the week of someone with a free app and more apps that rest: Premium
 * shows them all together (Geoff, 2026-12-25).
 */
export default function MoreInYourWeek({ text }: { text: string }) {
  const { c, t } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>
      <View style={[styles.icon, { backgroundColor: c.violetTint }]}>
        <Icon name="bars" size={20} color={c.violetText} />
      </View>
      <Text style={[t.title, { fontSize: 18, lineHeight: 24, color: c.textPrimary, textAlign: 'center' }]}>{tr('All your apps in one week')}</Text>
      <Text style={[t.body, { fontSize: 14, lineHeight: 20, color: c.textSecondary, textAlign: 'center' }]}>{text}</Text>
      <PrimaryButton
        label={tr('See Premium')}
        onPress={() => router.push({ pathname: '/paywall', params: { source: 'feature', feature: 'apps' } })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.lg, borderRadius: 20, borderWidth: 1, gap: space.md, alignItems: 'center' },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
