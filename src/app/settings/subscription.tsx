import React, { useState } from 'react';
import { Linking, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, GlassButton, PrimaryButton, SettingsScreen, TextButton } from '@/components';
import { BILLING_ENABLED, PLAY_SUBSCRIPTIONS_URL, PREMIUM_PREVIEW } from '@/config/billing';
import { FREE_LIMITS } from '@/lib/premium';
import { restore } from '@/services/billing';
import { usePremium } from '@/store/premium';
import { space, useTheme } from '@/theme';
import { FEATURES } from '@/config/features';
import { dateLocale, tr } from '@/i18n';

function formatDay(ms: number): string {
  return new Date(ms).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Settings → Premium: what you have, and how to change or cancel it. */
export default function Subscription() {
  const { c, t } = useTheme();
  const entitlement = usePremium((s) => s.entitlement);
  const entitled = usePremium((s) => s.entitled);
  const apply = usePremium((s) => s.apply);
  const challenge = usePremium((s) => s.challenge);
  const [note, setNote] = useState('');

  const until = formatDay(entitlement.expiresAt ?? 0);
  const status = !BILLING_ENABLED
    ? { title: tr('Everything is included'), text: tr('This version has no paid parts.') }
    : PREMIUM_PREVIEW
      ? { title: tr('Test version'), text: tr('Premium is unlocked for testing. Nothing is charged.') }
      : !entitlement.active || !entitled
        ? {
            title: tr('Free'),
            text: FEATURES.ai
              ? tr('Pauses, Think first, the daily limit, {apps} apps and {blocks} block. Free for good.', {
                  apps: FREE_LIMITS.scrollApps,
                  blocks: FREE_LIMITS.schedules,
                })
              : tr('Pauses, the daily limit, {apps} apps and {blocks} block. Free for good.', {
                  apps: FREE_LIMITS.scrollApps,
                  blocks: FREE_LIMITS.schedules,
                }),
          }
        : entitlement.kind === 'lifetime'
          ? { title: tr('Premium for life'), text: tr('Paid once. Nothing renews.') }
          : entitlement.kind === 'trial'
            ? {
                title: tr('Free trial'),
                text: entitlement.willRenew
                  ? tr('Free until {date}. After that Premium continues and Google Play charges you.', { date: until })
                  : tr('Cancelled. Premium stays until {date} and you won’t be charged.', { date: until }),
              }
            : {
                title: 'Premium',
                text: entitlement.willRenew
                  ? tr('Renews on {date}.', { date: until })
                  : tr('Cancelled. Premium stays until {date}; after that you keep the free version.', { date: until }),
              };

  async function onRestore() {
    setNote('');
    const e = await restore();
    if (e?.active) {
      await apply(e);
      setNote(tr('Premium is back.'));
    } else {
      setNote(
        usePremium.getState().available
          ? tr('No earlier purchase was found on this Google account.')
          : tr('Purchases are not available in this version yet.'),
      );
    }
  }

  const subscribed = entitlement.active && entitlement.kind !== 'lifetime' && !PREMIUM_PREVIEW;

  return (
    <SettingsScreen help="premium" backLabel={tr('Settings')} title={tr('Premium')} subtitle={tr('Payments go through Google Play. Your usage data never leaves your phone.')}>
      <GlassCard style={[styles.card, entitled ? { borderColor: c.accentBorder } : null]}>
        <Text style={[t.label, { color: entitled ? c.accent : c.textSecondary }]}>{tr('Your plan')}</Text>
        <Text style={[t.title, { color: c.textPrimary }]}>{status.title}</Text>
        <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>{status.text}</Text>
      </GlassCard>

      {!entitled ? (
        <PrimaryButton label={tr('See Premium')} onPress={() => router.push({ pathname: '/paywall', params: { source: 'settings' } })} />
      ) : null}
      {subscribed ? (
        <GlassButton label={tr('Manage or cancel in Google Play')} onPress={() => void Linking.openURL(PLAY_SUBSCRIPTIONS_URL)} />
      ) : null}
      <GlassButton label={tr('What ScreenLimit brings you')} onPress={() => router.push('/value')} />
      <GlassButton label={challenge ? tr('Your 7-day challenge') : tr('Start a 7-day challenge')} onPress={() => router.push('/challenge')} />
      <TextButton label={tr('Restore purchases')} onPress={() => void onRestore()} />
      {note ? <Text accessibilityRole="alert" style={[t.caption, { textAlign: 'center', color: c.textSecondary }]}>{note}</Text> : null}

      <Text style={[t.caption, { color: c.textMuted }]}>
        {tr('When Premium ends, nothing locks you in: a strict block ends, extra blocks rest, and ScreenLimit keeps pausing your {apps} most-used apps. Your settings stay, so Premium picks up where you left off.', { apps: FREE_LIMITS.scrollApps })}
      </Text>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs, borderRadius: 24 },
});
