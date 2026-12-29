import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { BottomSheet, GlassCard, HiddenWeek, Icon, OnboardingStep, PrimaryButton, SettingsPhone, TextButton } from '@/components';
import { STEP } from '@/lib/onboardingSteps';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { useOnboarding } from '@/store/onboarding';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';
import { Turtle } from '@/turtle';

/**
 * Usage access, asked as a reveal ("your week is already on your phone"), with a
 * picture of Android's page so people know what to look for. Not now is fine: the
 * setup goes on without numbers and never makes any up. The only place in the
 * setup that asks for it.
 */
export default function Access() {
  const { c, t } = useTheme();
  const perms = usePermissions();
  const measure = useOnboarding((s) => s.measure);
  const [declined, setDeclined] = useState(false);
  /** What to tap on Android's page, shown right before it opens. */
  const [how, setHow] = useState(false);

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
        subtitle={tr('You still get your turtle. Your numbers appear as soon as you allow usage access, any time, from Today.')}
        ctaLabel={tr('Allow it after all')}
        onContinue={() => void PauseLoopNative.openUsageAccessSettings()}
        skipLabel={tr('Continue without')}
        onSkip={() => router.push('/onboarding/moves')}
      >
        <View style={styles.center}>
          <Turtle pose="tea" height={150} move="idle" />
        </View>
        <GlassCard style={styles.card}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('What you miss for now')}</Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
            {tr('Your real screen time, apps picked for you, and the time you win back.')}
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
      onContinue={() => setHow(true)}
      skipLabel={tr('Not now')}
      onSkip={() => setDeclined(true)}
    >
      <HiddenWeek />
      <GlassCard style={[styles.card, styles.row]}>
        <Icon name="shield" size={22} color={c.link} strokeWidth={2.2} />
        <Text style={[t.bodyMedium, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
          {tr('It stays on this phone. No ads, no trackers.')}
        </Text>
      </GlassCard>
      <BottomSheet
        visible={how}
        onClose={() => setHow(false)}
        footer={
          <>
            <PrimaryButton
              label={tr('Open settings')}
              onPress={() => {
                setHow(false);
                void PauseLoopNative.openUsageAccessSettings();
              }}
            />
            <TextButton label={tr('Not now')} onPress={() => { setHow(false); setDeclined(true); }} />
          </>
        }
      >
        <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>{tr('This is what you tap')}</Text>
        <SettingsPhone kind="usage" />
      </BottomSheet>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingVertical: space.md },
  card: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.base },
});
