import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { tr } from '@/i18n';
import { appName } from '@/lib/appName';
import { STEP } from '@/lib/onboardingSteps';
import { FREE_APPS } from '@/lib/premium';
import { pickApps } from '@/services/appPicker';
import { usePremium } from '@/store/premium';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';

import AppIcon from './AppIcon';
import AppName from './AppName';
import { GlassButton, PrimaryButton } from './Buttons';
import GlassCard from './GlassCard';
import OnboardingStep from './OnboardingStep';
import { BreathShield } from './OnboardingArt';

/**
 * O2 on an iPhone that keeps your minutes and the names of your apps to
 * itself: they are ticked in Apple's list, and iOS draws the ones you chose.
 */
export default function AppleAppsStep() {
  const { c, t } = useTheme();
  const entitled = usePremium((s) => s.entitled);
  const chosen = useUsage((s) => s.apps).filter((a) => a.selected && a.category === 'scroll');
  const next = () => router.push('/onboarding/timers');

  return (
    <OnboardingStep
      step={STEP.apps}
      title={tr('Which apps pull you in?')}
      subtitle={tr('Your iPhone shows its own list. Tick the apps that get a pause; you can change it any time.')}
      onContinue={next}
      cta={chosen.length === 0 ? <PrimaryButton label={tr('Choose apps')} onPress={() => void pickApps()} /> : undefined}
      skipLabel={chosen.length === 0 ? tr('Not now') : undefined}
      onSkip={next}
    >
      {chosen.length === 0 ? (
        <View style={styles.center}>
          <BreathShield size={120} />
        </View>
      ) : (
        <>
          <GlassCard padded={false} style={styles.list}>
            {chosen.map((a, i) => (
              <View key={a.package} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}>
                <AppIcon packageName={a.package} label={appName(a.package, a.label)} size={40} />
                <AppName packageName={a.package} label={appName(a.package, a.label)} numberOfLines={1} style={[t.heading, { flex: 1, fontSize: 16, color: c.textPrimary }]} />
              </View>
            ))}
          </GlassCard>
          <GlassButton label={tr('Change your choice')} onPress={() => void pickApps()} />
          {!entitled && chosen.length > FREE_APPS ? (
            <Text style={[t.caption, { color: c.textSecondary }]}>
              {tr('One app is free, for as long as you like. Premium pauses them all, and its first month is free.')}
            </Text>
          ) : null}
        </>
      )}
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingVertical: space.xl },
  list: { paddingHorizontal: space.base, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64 },
});
