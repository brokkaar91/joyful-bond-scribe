import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';

import { Chip, FactCard, GlassCard, PrimaryButton, SettingsScreen, TextButton } from '@/components';
import { FEATURES } from '@/config/features';
import { factById } from '@/data/facts';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * A8 — Your circle (SPEC.md §9).
 *
 * The one feature that needs a backend, so it is opt-in and switched off by
 * default. The Supabase project (EU, Frankfurt) is phase 4; this screen states
 * exactly what would be shared before anyone signs up for anything.
 */
export default function Circle() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const fact = factById('pnas-nexus-2025-people');

  const shared = [
    tr('Your display name'),
    tr('Your weekly total — one number, only if you switch that on'),
    tr('Unlock requests you send, kept for 30 days'),
    tr('Shared pause sessions you join'),
  ];

  const never = [
    tr('Which apps you use'),
    tr('What you were looking for during a pause'),
    tr('Your answers, needs or intentions'),
    tr('Anything you typed into an AI app'),
    tr('Your messages'),
  ];

  if (!FEATURES.circle) {
    return (
      <SettingsScreen backLabel={tr('Settings')} title={tr('Your circle')}>
        <Text style={[t.body, { color: c.textSecondary }]}>
          {tr('This build ships without the circle. Everything stays on your phone.')}
        </Text>
      </SettingsScreen>
    );
  }

  return (
    <SettingsScreen
      backLabel={tr('Settings')}
      title={tr('Your circle')}
      subtitle={tr('Optional. Use your phone more consciously, together with someone you trust.')}
    >
      <Chip label={tr('Needs an account · adults only')} tone="tint" />

      <GlassCard style={styles.card}>
        <Text style={[t.heading, { color: c.textPrimary }]}>{tr('What they would see')}</Text>
        {shared.map((s) => (
          <Text key={s} style={[t.body, { color: c.textPrimary }]}>
            · {s}
          </Text>
        ))}
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.heading, { color: c.textPrimary }]}>{tr('What they never see')}</Text>
        {never.map((s) => (
          <Text key={s} style={[t.body, { color: c.textSecondary }]}>
            · {s}
          </Text>
        ))}
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>{tr('Where it would live')}</Text>
        <Text style={[t.body, { color: c.textPrimary }]}>
          {tr('A Supabase project in the EU (Frankfurt), with row-level security so nobody but you and the person you invited can read your row. Either of you can leave at any time, and deleting your account deletes it all.')}
        </Text>
      </GlassCard>

      {settings.isModuleOn('circle') ? (
        <PrimaryButton label={tr('Invite someone')} onPress={() => undefined} disabled />
      ) : (
        <>
          <Text style={[t.caption, { color: c.textMuted }]}>
            {tr('The circle is off. Nothing is created until you switch it on.')}
          </Text>
          <TextButton label={tr('Open Modules')} onPress={() => router.push('/settings/modules')} />
        </>
      )}

      <Text style={[t.caption, { color: c.textMuted }]}>
        {tr('Accounts and invites arrive in phase 4. Until then this screen exists so you can read the terms before there is anything to sign up to.')}
      </Text>

      {fact ? <FactCard fact={fact} compact /> : null}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs },
});
