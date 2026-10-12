import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';

import { DetoxField, GlassCard, Icon, OnboardingStep, StrictShield, detoxErrorText } from '@/components';
import { MIN_AGE, isLeagueCode } from '@/lib/detox';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { cachedLeague, joinLeague, leaveLeague, myDetox, pendingLeagueCode, previewLeague } from '@/services/detox';
import { useDetox } from '@/store/detox';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

type Step = 'access' | 'name' | 'ready';

/**
 * Joining as a new friend: "Join Sanne's league" in three short screens —
 * usage access, your name and age, done — then the toolkit (DT2). The rest of
 * the usual onboarding is offered later. The code comes from the link's
 * install referrer, or from the address.
 */
export default function JoinLeague() {
  const { c, t } = useTheme();
  const params = useLocalSearchParams<{ code?: string }>();
  const perms = usePermissions();
  const setLeague = useDetox((s) => s.set);
  const [code, setCode] = useState<string | null>(isLeagueCode(params.code) ? params.code : null);
  const [preview, setPreview] = useState<{ name: string; by: string | null; full: boolean } | null>(null);
  const [step, setStep] = useState<Step>('access');
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (code) return;
    void pendingLeagueCode().then((p) => (p ? setCode(p) : router.replace('/today')));
  }, [code]);

  useEffect(() => {
    if (code) void previewLeague(code).then(setPreview);
  }, [code]);

  // Back from Android's settings: usage access may have just been given.
  useFocusEffect(
    useCallback(() => {
      void perms.refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );
  useEffect(() => {
    if (step === 'access' && perms.usageStats) setStep('name');
  }, [perms.usageStats, step]);

  const title = preview?.by ? tr('Join {name}’s league', { name: preview.by }) : tr('Join the league');

  // One league at a time: already in another one, ask before leaving it.
  useEffect(() => {
    if (!code) return;
    void Promise.all([myDetox(), cachedLeague()]).then(([mine, current]) => {
      if (!mine) return;
      if (mine.code === code) {
        router.replace('/detox');
        return;
      }
      Alert.alert(
        tr('You’re in a league already'),
        tr('One league at a time. Leave “{name}” quietly and join this one?', { name: current?.name ?? '' }),
        [
          { text: tr('Stay'), style: 'cancel', onPress: () => router.replace('/detox') },
          { text: tr('Leave and join'), onPress: () => void leaveLeague().then(() => setLeague(null)) },
        ],
        { cancelable: false },
      );
    });
  }, [code, setLeague]);

  async function join() {
    if (!code) return;
    const n = Number(age);
    if (!Number.isInteger(n) || n < MIN_AGE) {
      setError(tr('Detox Together is for 16 and over.'));
      return;
    }
    setBusy(true);
    setError(null);
    const r = await joinLeague({ code, name, age: n, why });
    setBusy(false);
    if (!r.ok) {
      setError(detoxErrorText(r.error));
      return;
    }
    await setLeague(r.value);
    setStep('ready');
  }

  if (step === 'access') {
    return (
      <OnboardingStep
        step={1}
        totalSteps={3}
        title={title}
        subtitle={tr('First, one switch: Android’s own screen-time log, so ScreenLimit can set your goal. It stays on this phone.')}
        ctaLabel={tr('Allow usage access')}
        onContinue={() => void PauseLoopNative.openUsageAccessSettings()}
      >
        {preview?.full ? <Text style={[t.body, { color: c.amber }]}>{tr('This league is full: six is the most.')}</Text> : null}
        <GlassCard style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>{tr('Shared with your league')}</Text>
          <Text style={[t.body, { color: c.textPrimary }]}>{tr('Your name, your day dots, points, streaks and badges.')}</Text>
          <Text style={[t.label, { color: c.textMuted }]}>{tr('Never shared')}</Text>
          <Text style={[t.body, { color: c.textPrimary }]}>{tr('Minutes, apps, times or messages.')}</Text>
        </GlassCard>
      </OnboardingStep>
    );
  }

  if (step === 'name') {
    return (
      <OnboardingStep
        step={2}
        totalSteps={3}
        title={preview ? preview.name : title}
        subtitle={tr('How your league will know you.')}
        ctaLabel={busy ? tr('One moment…') : tr('Join')}
        ctaDisabled={busy || !name.trim() || !age}
        onContinue={() => void join()}
      >
        <DetoxField label={tr('Your name in the league')} value={name} onChange={setName} placeholder={tr('Joris')} max={24} />
        <DetoxField label={tr('Your age (16+)')} value={age} onChange={(v) => setAge(v.replace(/\D/g, '').slice(0, 3))} placeholder="20" keyboard="number-pad" max={3} />
        <DetoxField label={tr('Why I’m in (optional, only your league sees it)')} value={why} onChange={setWhy} placeholder={tr('More sleep before my exams')} max={80} />
        {error ? <Text style={[t.caption, { color: c.amber }]}>{error}</Text> : null}
      </OnboardingStep>
    );
  }

  return (
    <OnboardingStep
      step={3}
      totalSteps={3}
      title={tr('You’re in')}
      subtitle={tr('Your detox starts tomorrow: day 1 is your first full day. Your goal is an hour under your usual day (half an hour under two hours), and you can change it in your league.')}
      ctaLabel={tr('Next: your toolkit')}
      onContinue={() => router.replace({ pathname: '/detox/toolkit', params: { next: 'league' } })}
    >
      <View style={styles.badge}>
        <StrictShield size={120} tone="mint">
          <Icon name="check" size={40} color="#F1EDFF" strokeWidth={2.6} />
        </StrictShield>
      </View>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  badge: { alignItems: 'center', paddingVertical: space.lg },
});
