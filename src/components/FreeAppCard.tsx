import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import type { AppRow } from '@/db/repositories';
import { tr, trCount } from '@/i18n';
import { appName } from '@/lib/appName';
import { requirePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';

import AppIcon from './AppIcon';
import { GlassButton, PrimaryButton, TextButton } from './Buttons';
import GlassCard from './GlassCard';

/**
 * On the free version one app is paused (Geoff, 2026-12-22). Whoever chose
 * more, in the first minutes or during the free month, sees once which one it
 * is now and that the others rest: silence would look like a broken app.
 * "Fine by me" keeps it as it is, and the card never comes back.
 */
export default function FreeAppCard({ active, resting }: { active: AppRow; resting: AppRow[] }) {
  const { c, t } = useTheme();
  const setFreeApp = useSettings((s) => s.setFreeApp);
  const first = resting[0]!;
  return (
    <GlassCard style={styles.card}>
      <View style={styles.head}>
        <AppIcon packageName={active.package} label={appName(active.package, active.label)} size={44} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('{app} is your free app', { app: appName(active.package, active.label) })}</Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
            {resting.length === 1
              ? tr('{app} is resting: it opens without a shield.', { app: appName(first.package, first.label) })
              : trCount(resting.length - 1, '{app} and {n} other app are resting: they open without a shield.', '{app} and {n} other apps are resting: they open without a shield.', {
                  app: appName(first.package, first.label),
                })}
          </Text>
        </View>
      </View>
      <PrimaryButton label={tr('A shield for all my apps')} onPress={() => requirePremium('apps')} />
      <GlassButton label={tr('Choose another app')} onPress={() => router.push('/settings/apps')} />
      <TextButton label={tr('Fine by me')} onPress={() => void setFreeApp(active.package)} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, borderRadius: 24 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xs },
});
