import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import { PrimaryButton } from './Buttons';
import Icon from './Icon';

/**
 * Where the free part of the week stops (Geoff, 2026-12-23: the week's analysis
 * is Premium). Free shows the result; `text` says what the analysis adds here.
 */
export default function MoreInYourWeek({ text }: { text: string }) {
  const { c, t } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>
      <View style={[styles.icon, { backgroundColor: c.violetTint }]}>
        <Icon name="lock" size={20} color={c.violetText} />
      </View>
      <Text style={[t.title, { fontSize: 18, lineHeight: 24, color: c.textPrimary, textAlign: 'center' }]}>{tr('There is more in your week')}</Text>
      <Text style={[t.body, { fontSize: 14, lineHeight: 20, color: c.textSecondary, textAlign: 'center' }]}>{text}</Text>
      <PrimaryButton
        label={tr('See your full week with Premium')}
        onPress={() => router.push({ pathname: '/paywall', params: { source: 'feature', feature: 'report' } })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.lg, borderRadius: 20, borderWidth: 1, gap: space.md, alignItems: 'center' },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
