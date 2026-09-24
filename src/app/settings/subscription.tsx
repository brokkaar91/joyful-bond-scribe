import React, { useState } from 'react';
import { Linking, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, GlassButton, PrimaryButton, SettingsScreen, TextButton } from '@/components';
import { BILLING_ENABLED, PLAY_SUBSCRIPTIONS_URL, PREMIUM_PREVIEW } from '@/config/billing';
import { FREE_LIMITS } from '@/lib/premium';
import { restore } from '@/services/billing';
import { usePremium } from '@/store/premium';
import { space, useTheme } from '@/theme';

function formatDay(ms: number): string {
  return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Settings → Premium: what you have, and how to change or cancel it. */
export default function Subscription() {
  const { c, t } = useTheme();
  const entitlement = usePremium((s) => s.entitlement);
  const entitled = usePremium((s) => s.entitled);
  const apply = usePremium((s) => s.apply);
  const challenge = usePremium((s) => s.challenge);
  const [note, setNote] = useState('');

  const status = !BILLING_ENABLED
    ? { title: 'Everything is included', text: 'This version has no paid parts.' }
    : PREMIUM_PREVIEW
      ? { title: 'Test version', text: 'Premium is unlocked for testing. Nothing is charged.' }
      : !entitlement.active || !entitled
        ? {
            title: 'Free',
            text: `Pauses, Think first, the daily limit, ${FREE_LIMITS.scrollApps} apps and ${FREE_LIMITS.schedules} block. Free for good.`,
          }
        : entitlement.kind === 'lifetime'
          ? { title: 'Premium for life', text: 'Paid once. Nothing renews.' }
          : entitlement.kind === 'trial'
            ? {
                title: 'Free trial',
                text: entitlement.willRenew
                  ? `Free until ${formatDay(entitlement.expiresAt ?? 0)}. After that Premium continues and Google Play charges you.`
                  : `Cancelled. Premium stays until ${formatDay(entitlement.expiresAt ?? 0)} and you won’t be charged.`,
              }
            : {
                title: 'Premium',
                text: entitlement.willRenew
                  ? `Renews on ${formatDay(entitlement.expiresAt ?? 0)}.`
                  : `Cancelled. Premium stays until ${formatDay(entitlement.expiresAt ?? 0)}; after that you keep the free version.`,
              };

  async function onRestore() {
    setNote('');
    const e = await restore();
    if (e?.active) {
      await apply(e);
      setNote('Premium is back.');
    } else {
      setNote('No earlier purchase was found on this Google account.');
    }
  }

  const subscribed = entitlement.active && entitlement.kind !== 'lifetime' && !PREMIUM_PREVIEW;

  return (
    <SettingsScreen backLabel="Settings" title="Premium" subtitle="Payments go through Google Play. Your usage data never leaves your phone.">
      <GlassCard style={[styles.card, entitled ? { borderColor: c.accentBorder } : null]}>
        <Text style={[t.label, { color: entitled ? c.accent : c.textSecondary }]}>Your plan</Text>
        <Text style={[t.title, { color: c.textPrimary }]}>{status.title}</Text>
        <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>{status.text}</Text>
      </GlassCard>

      {!entitled ? (
        <PrimaryButton label="See Premium" onPress={() => router.push({ pathname: '/paywall', params: { source: 'settings' } })} />
      ) : null}
      {subscribed ? (
        <GlassButton label="Manage or cancel in Google Play" onPress={() => void Linking.openURL(PLAY_SUBSCRIPTIONS_URL)} />
      ) : null}
      <GlassButton label={challenge ? 'Your 7-day challenge' : 'Start a 7-day challenge'} onPress={() => router.push('/challenge')} />
      <TextButton label="Restore purchases" onPress={() => void onRestore()} />
      {note ? <Text accessibilityRole="alert" style={[t.caption, { textAlign: 'center', color: c.textSecondary }]}>{note}</Text> : null}

      <Text style={[t.caption, { color: c.textMuted }]}>
        When Premium ends, nothing locks you in: a strict block ends, extra blocks rest, and Screenlimit keeps pausing your{' '}
        {FREE_LIMITS.scrollApps} most-used apps. Your settings stay, so Premium picks up where you left off.
      </Text>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs, borderRadius: 24 },
});
