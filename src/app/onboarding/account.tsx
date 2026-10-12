import React, { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AccountSignIn, GlassCard, OnboardingStep } from '@/components';
import { accountsAvailable } from '@/config/accounts';
import { STEP } from '@/lib/onboardingSteps';
import { useAccount } from '@/store/account';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * Right before the paywall (Geoff, 2026-10-12): an optional account, with
 * Google or an e-mail code. "Later" always works; marketing e-mail is a
 * separate box that starts unticked. Only the e-mail address is stored, never
 * screen time or apps.
 */
export default function AccountStep() {
  const { c, t } = useTheme();
  const { loaded, account, load } = useAccount();
  // Signing in sets the account and calls onDone: go on to the paywall once.
  const gone = useRef(false);
  const toPaywall = useCallback(() => {
    if (gone.current) return;
    gone.current = true;
    router.replace({ pathname: '/paywall', params: { source: 'onboarding' } });
  }, []);

  useEffect(() => {
    if (!accountsAvailable()) toPaywall();
    else if (!loaded) void load();
  }, [loaded, load, toPaywall]);

  // Already signed in (back from the paywall, or a second run): straight on.
  useEffect(() => {
    if (account) toPaywall();
  }, [account, toPaywall]);

  return (
    <OnboardingStep
      step={STEP.account}
      title={tr('Save your spot')}
      subtitle={tr('An account takes ten seconds. You’ll need it for group leaderboards later.')}
      // The sign-in has its own buttons; "Later" goes on without an account.
      onContinue={toPaywall}
      cta={<View />}
      skipLabel={tr('Later')}
      onSkip={toPaywall}
    >
      <AccountSignIn onDone={toPaywall} />
      <GlassCard style={styles.card}>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {tr('We keep your e-mail address and, if you tick the box, that you want our e-mails. Never your screen time or your apps: those stay on this phone.')}
        </Text>
      </GlassCard>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
});
