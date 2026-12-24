import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { BreathShield, GlassCard, HiddenWeek, Icon, OnboardingStep, useOnShow } from '@/components';
import { tr } from '@/i18n';
import { phoneRegion } from '@/i18n/detect';
import { mayShareMinutes } from '@/lib/iphoneUsage';
import { STEP } from '@/lib/onboardingSteps';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { useOnboarding } from '@/store/onboarding';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';

/**
 * NO2 on an iPhone: one question from Apple for everything, so it is asked here
 * and the pause needs it too. In the EU the answer can bring your minutes; then
 * the week comes up, as on Android. Without them the onboarding goes on and
 * never makes any up. Not now is fine.
 */
export default function Access() {
  const { c, t } = useTheme();
  const perms = usePermissions();
  const measure = useOnboarding((s) => s.measure);
  const reading = useOnboarding((s) => s.measuring) && perms.usageStats;
  const [declined, setDeclined] = useState(false);
  const minutes = mayShareMinutes(phoneRegion());

  useOnShow(
    useCallback(() => {
      void usePermissions.getState().refresh();
    }, []),
  );

  useEffect(() => {
    if (!perms.usageStats) return;
    void measure().then(() => router.replace('/onboarding/reveal'));
  }, [perms.usageStats, measure]);

  async function ask() {
    await PauseLoopNative.openAccessibilitySettings();
    await perms.refresh();
    const now = usePermissions.getState();
    if (now.usageStats) return;
    if (now.accessibility) router.push('/onboarding/moves');
    else setDeclined(true);
  }

  if (declined && !perms.accessibility) {
    return (
      <OnboardingStep
        step={STEP.access}
        title={tr('No problem. You can do this later.')}
        subtitle={tr('Until you say yes, your iPhone doesn’t let ScreenLimit pause or block anything. You can do it any time, from Today.')}
        ctaLabel={tr('Allow it after all')}
        onContinue={() => void ask()}
        skipLabel={tr('Continue without')}
        onSkip={() => router.push('/onboarding/moves')}
      >
        <View style={styles.center}>
          <BreathShield size={120} />
        </View>
      </OnboardingStep>
    );
  }

  return (
    <OnboardingStep
      step={STEP.access}
      title={minutes ? tr('Your week is already on your phone') : tr('One yes, and ScreenLimit can step in')}
      subtitle={
        reading
          ? tr('Reading your own screen-time data…')
          : minutes
            ? tr('Your iPhone keeps track of every minute. One yes, and you see it clearly, for the first time.')
            : tr('Your iPhone puts a pause in front of the apps you choose. For that it asks you once for access to Screen Time.')
      }
      ctaLabel={tr('Allow Screen Time')}
      ctaDisabled={reading}
      onContinue={() => void ask()}
      skipLabel={reading ? undefined : tr('Not now')}
      onSkip={() => setDeclined(true)}
    >
      {minutes ? (
        <HiddenWeek />
      ) : (
        <View style={styles.center}>
          <BreathShield size={120} />
        </View>
      )}
      <GlassCard style={styles.card}>
        <Line icon="shield" text={tr('It stays on this phone. No ads, no trackers.')} />
        <Line icon="eye" text={tr('Your iPhone asks for it in its own words, and checks that it’s you. The pause and your blocks need it too.')} />
        <Line icon="globe" text={tr('Apple’s question also covers websites. ScreenLimit never looks at which ones you visit.')} />
      </GlassCard>
    </OnboardingStep>
  );

  function Line({ icon, text }: { icon: 'shield' | 'eye' | 'globe'; text: string }) {
    return (
      <View style={styles.row}>
        <Icon name={icon} size={20} color={c.accent} />
        <Text style={[t.body, { flex: 1, fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>{text}</Text>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingVertical: space.md },
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
