import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';

import { AccountSignIn, GlassButton, GlassCard, SettingsScreen, TextButton, Toggle, accountErrorText } from '@/components';
import { accountsAvailable } from '@/config/accounts';
import { marketingChoice, saveMarketingChoice } from '@/services/account';
import { useAccount } from '@/store/account';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * Settings → Account: sign in (Google or an e-mail code), the marketing
 * choice, sign out, and delete the account with everything stored with it
 * (Google Play requires deleting in the app).
 */
export default function AccountSettings() {
  const { c, t } = useTheme();
  const { loaded, account, load, signOut, remove } = useAccount();
  const [marketing, setMarketing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loaded) void load();
  }, [loaded, load]);

  useEffect(() => {
    if (account) void marketingChoice().then(setMarketing);
  }, [account]);

  if (!accountsAvailable()) return <Redirect href="/more" />;

  function confirmDelete() {
    Alert.alert(
      tr('Delete your account?'),
      tr('Your e-mail address and your e-mail choice are deleted at once. ScreenLimit keeps working on this phone, and your Premium stays with Google Play.'),
      [
        { text: tr('Cancel'), style: 'cancel' },
        {
          text: tr('Delete'),
          style: 'destructive',
          onPress: () =>
            void remove().then((r) => {
              if (!r.ok) setError(accountErrorText(r.error));
            }),
        },
      ],
    );
  }

  return (
    <SettingsScreen
      backLabel={tr('Settings')}
      title={tr('Account')}
      subtitle={account ? undefined : tr('Optional. You’ll need it for group leaderboards later. Your screen time never goes to it.')}
    >
      {account ? (
        <>
          <GlassCard style={styles.card}>
            <Text style={[t.label, { color: c.textMuted }]}>{tr('Signed in as')}</Text>
            <Text style={[t.heading, { color: c.textPrimary }]}>{account.email ?? tr('Your account')}</Text>
          </GlassCard>
          <GlassCard style={[styles.card, styles.row]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Tips and news by e-mail')}</Text>
              <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Now and then. Stop any time.')}</Text>
            </View>
            <Toggle
              value={marketing}
              label={tr('Tips and news by e-mail')}
              onChange={(v) => {
                setMarketing(v);
                void saveMarketingChoice(v).then((r) => {
                  if (!r.ok) {
                    setMarketing(!v);
                    setError(accountErrorText(r.error));
                  }
                });
              }}
            />
          </GlassCard>
          {error ? <Text style={[t.caption, { color: c.amber }]}>{error}</Text> : null}
          <GlassButton label={tr('Sign out')} onPress={() => void signOut()} />
          <TextButton label={tr('Delete my account')} onPress={confirmDelete} />
        </>
      ) : (
        <AccountSignIn onDone={() => router.back()} />
      )}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
