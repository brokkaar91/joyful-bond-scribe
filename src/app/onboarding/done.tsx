import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { OnboardingStep, Reveal, thud, useIntro } from '@/components';
import { accountsAvailable } from '@/config/accounts';
import { APP_NAME } from '@/config/brand';
import { FIRST_NAME, NAME_MAX, useGame } from '@/game/store';
import { tr } from '@/i18n';
import { STEP } from '@/lib/onboardingSteps';
import { protectionStatus } from '@/lib/protection';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { scheduleWeeklyReport } from '@/services/notifications';
import { usePermissions } from '@/store/permissions';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { Turtle } from '@/turtle';

/** To begin with; a name is easier to choose than to think up. */
const NAMES = [FIRST_NAME, 'Flash', 'Sushi', 'Shelly'] as const;

/** The last step: he gets a name, and from then on he is theirs. It only says that he is on guard when he really is. */
export default function Done() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const apps = useUsage((s) => s.apps);
  const perms = usePermissions();
  const play = useIntro();
  const [name, setName] = useState(() => useGame.getState().name);
  const status = protectionStatus(perms);
  const detecting = status === 'protected' || status === 'backup';
  const ready = detecting && apps.some((a) => a.selected);

  async function finish() {
    await useGame.getState().rename(name).catch(() => undefined);
    await settings.completeOnboarding();
    // Notifications are asked when their time is up for the first time (src/lib/askNotifications.ts); until then this may fail.
    await scheduleWeeklyReport().catch(() => undefined);
    await syncNativeWatchLists().catch(() => undefined);
    await useGame.getState().refresh().catch(() => undefined);
    // An optional account first, when this build has one. Then Premium; the free version is always a choice on that screen.
    if (accountsAvailable()) router.replace('/onboarding/account');
    else router.replace({ pathname: '/paywall', params: { source: 'onboarding' } });
  }

  const text = ready
    ? tr('Your deal starts now. Open one of your apps and see what happens.')
    : detecting
      ? tr('No apps are chosen yet. Pick them on Today whenever you are ready.')
      : tr('Everything is set, but {app} can’t see yet which app opens. Switch your shield on from Today whenever you are ready.', { app: APP_NAME });
  return (
    <OnboardingStep step={STEP.done} title={tr('This is your turtle. What’s his name?')} ctaLabel={tr('Let’s start!')} onContinue={() => void finish()}>
      <View style={styles.him}>
        <View style={[styles.round, { backgroundColor: c.halo }]} />
        <Turtle key={name ? 'named' : 'none'} pose={name ? 'joy' : 'hello'} height={220} move={play || name ? 'hop' : 'idle'} delay={play ? 250 : 0} />
      </View>
      <View style={[styles.field, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={NAME_MAX}
          placeholder={FIRST_NAME}
          placeholderTextColor={c.textMuted}
          accessibilityLabel={tr('The name of your turtle')}
          returnKeyType="done"
          style={[t.title, styles.input, { color: c.textPrimary }]}
        />
      </View>
      <View style={styles.names}>
        {NAMES.map((n) => {
          const on = n === name;
          return (
            <Pressable key={n} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { thud(); setName(n); }} style={[styles.name, { backgroundColor: on ? c.lime : c.glass, borderColor: on ? c.ink : c.glassBorder }]}>
              <Text style={[t.bodyMedium, { color: on ? c.textOnAccent : c.textPrimary }]}>{n}</Text>
            </Pressable>
          );
        })}
      </View>
      <Reveal play={play} delay={700}>
        <Text style={[t.bodyMedium, { textAlign: 'center', color: ready ? c.textSecondary : c.amber }]}>{text}</Text>
      </Reveal>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  him: { alignItems: 'center', justifyContent: 'flex-end', height: 248 },
  round: { position: 'absolute', bottom: 0, width: 232, height: 232, borderRadius: 116 },
  field: { borderRadius: 22, borderWidth: 2, borderBottomWidth: 4 },
  input: { minHeight: 60, textAlign: 'center', paddingVertical: 0, paddingHorizontal: space.base },
  names: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  name: { minHeight: 48, borderRadius: 18, borderWidth: 2, borderBottomWidth: 4, paddingHorizontal: space.base, alignItems: 'center', justifyContent: 'center' },
});
