import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { BreathShield, GlassCard, HiddenWeek, Icon, OnboardingStep, SettingsHint } from '@/components';
import { PROEF } from '@/config/trial';
import { STEP } from '@/lib/onboardingSteps';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import Permissions from '@/proef/permissions/Permissions';
import { useOnboarding } from '@/store/onboarding';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * NO2 — usage access, asked as a reveal ("your week is already on your
 * phone"), with a picture of Android's page so people know what to look for
 * (NO2b). Not now is fine (NO2c): the onboarding goes on without numbers and
 * never makes any up. The only place in the onboarding that asks for it.
 */
export default function Access() {
  // The trial app asks for everything here, on one screen (docs/PROEF.md).
  return PROEF ? <Permissions onBack={() => (router.canGoBack() ? router.back() : undefined)} next={() => void afterPermissions()} /> : <AccessStep />;
}

async function afterPermissions() {
  await useOnboarding.getState().measure().catch(() => undefined);
  router.push(usePermissions.getState().usageStats ? '/onboarding/reveal' : '/onboarding/moves');
}

function AccessStep() {
  const { c, t } = useTheme();
  const perms = usePermissions();
  const measure = useOnboarding((s) => s.measure);
  const [declined, setDeclined] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void perms.refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  // Back from Android's page with access on: straight to the numbers.
  useEffect(() => {
    if (!perms.usageStats) return;
    void measure().then(() => router.replace('/onboarding/reveal'));
  }, [perms.usageStats, measure]);

  if (declined) {
    return (
      <OnboardingStep
        step={STEP.access}
        title={tr('No problem. We start without your numbers.')}
        subtitle={tr('You still get the pause and blocks. Your numbers appear as soon as you allow usage access, any time, from Today.')}
        ctaLabel={tr('Allow it after all')}
        onContinue={() => void PauseLoopNative.openUsageAccessSettings()}
        skipLabel={tr('Continue without')}
        onSkip={() => router.push('/onboarding/moves')}
      >
        <View style={styles.center}>
          <BreathShield size={90} />
        </View>
        <GlassCard style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>{tr('What you miss for now')}</Text>
          <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>
            {tr('Your real screen time and years, apps picked for you, and time back measured.')}
          </Text>
        </GlassCard>
      </OnboardingStep>
    );
  }

  return (
    <OnboardingStep
      step={STEP.access}
      title={tr('Your week is already on your phone')}
      subtitle={tr('Android keeps track of every minute. One switch, and you see it clearly, for the first time.')}
      ctaLabel={tr('Allow usage access')}
      onContinue={() => void PauseLoopNative.openUsageAccessSettings()}
      skipLabel={tr('Not now')}
      onSkip={() => setDeclined(true)}
    >
      <HiddenWeek />
      <GlassCard style={[styles.card, styles.row]}>
        <Icon name="shield" size={20} color={c.accent} />
        <Text style={[t.body, { flex: 1, fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>
          {tr('It stays on this phone. No ads, no trackers.')}
        </Text>
      </GlassCard>
      <SettingsHint page={tr('Usage access')} text={tr('Find ScreenLimit and switch it on. Then tap back: we’re waiting with your numbers.')} />
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingVertical: space.md },
  card: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
