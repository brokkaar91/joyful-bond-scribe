import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AppIcon, BreathingShield, GlassButton, OnboardingStep, PauseBackdrop, PrimaryButton } from '@/components';
import { appName } from '@/lib/appName';
import { STEP } from '@/lib/onboardingSteps';
import { useAppIcons } from '@/store/icons';
import { useMeasured } from '@/store/onboarding';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

const FALLBACK_APP = 'com.instagram.android';

/**
 * NO5 — feel it: the real pause, on the app that pulls this person most, with
 * the aurora breathing along (SP1). Eight seconds, then the choice; "Open
 * anyway" is there too, so it is clear from the start that no one is ever
 * locked in (CLAUDE.md rule 5). Both go on: nothing opens here.
 */
export default function FeelStep() {
  const { c, t } = useTheme();
  const labels = useAppIcons((s) => s.labels);
  const measured = useMeasured();
  const [paused, setPaused] = useState(true);
  const top = measured?.top[0];
  const pkg = top?.pkg ?? FALLBACK_APP;
  const app = appName(pkg, labels[pkg]);
  const next = () => router.push('/onboarding/moves');

  return (
    <OnboardingStep
      step={STEP.feel}
      title={tr('A pause before {app}', { app })}
      onContinue={next}
      backdrop={<PauseBackdrop scene="aurora" />}
      cta={
        <View style={styles.buttons}>
          <PrimaryButton label={tr('Let it go')} onPress={next} />
          <GlassButton label={paused ? tr('Open anyway (after the pause)') : tr('Open anyway')} disabled={paused} onPress={next} />
        </View>
      }
      footnote={tr('This is what happens every time you open {app}. You always choose.', { app })}
    >
      <View style={styles.intro}>
        <AppIcon packageName={pkg} label={app} size={34} />
        <Text style={[t.body, { flex: 1, fontSize: 15, color: c.textSecondary }]}>{tr('Say you just opened {app}. Try it:', { app })}</Text>
      </View>
      <View style={styles.shield}>
        <BreathingShield seconds={8} size={150} onDone={() => setPaused(false)} />
        {top && top.opensYesterday > 0 ? (
          <Text style={[t.body, styles.message, { color: c.textSecondary }]}>
            {trCount(top.opensYesterday, 'You opened it once yesterday.', 'You opened it {n} times yesterday.')}
          </Text>
        ) : null}
      </View>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  intro: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  shield: { alignItems: 'center', gap: space.md, paddingVertical: space.lg },
  message: { fontSize: 15, fontStyle: 'italic', textAlign: 'center' },
  buttons: { gap: space.md },
});
