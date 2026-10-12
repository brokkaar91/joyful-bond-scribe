import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { DetoxField, GlassCard, Icon, PrimaryButton, SettingsScreen, UsageAccessNotice, detoxErrorText, useNeedsUsageAccess } from '@/components';
import { clampGoal, detoxGoal, MIN_AGE } from '@/lib/detox';
import { formatDuration } from '@/lib/format';
import { createLeague, usualDaily } from '@/services/detox';
import { useDetox } from '@/store/detox';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * DT1 — Start a detox: your goal (your usual day minus an hour, or half an
 * hour under two hours; changeable, never above the usual day), the league's
 * name, your name, an optional reason and your age (16+).
 */
export default function StartDetox() {
  const { c, t } = useTheme();
  const needsUsage = useNeedsUsageAccess();
  const setLeague = useDetox((s) => s.set);
  const [usual, setUsual] = useState<number | null>(null);
  const [goal, setGoal] = useState(0);
  const [name, setName] = useState('');
  const [leagueName, setLeagueName] = useState('');
  const [why, setWhy] = useState('');
  const [age, setAge] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void usualDaily().then((u) => {
      setUsual(u);
      setGoal(detoxGoal(u));
    });
  }, []);

  const ageNumber = Number(age);
  const ready = !!usual && name.trim().length > 0 && Number.isInteger(ageNumber) && age.length > 0;

  async function start() {
    if (!usual) return;
    if (ageNumber < MIN_AGE) {
      setError(tr('Detox Together is for 16 and over.'));
      return;
    }
    setBusy(true);
    setError(null);
    const r = await createLeague({ leagueName: leagueName.trim() || tr('{name}’s league', { name: name.trim() }), name, age: ageNumber, why, goal });
    setBusy(false);
    if (!r.ok) {
      setError(detoxErrorText(r.error));
      return;
    }
    await setLeague(r.value);
    router.replace({ pathname: '/detox/toolkit', params: { next: 'invite' } });
  }

  if (needsUsage) {
    return (
      <SettingsScreen backLabel={tr('Back')} title={tr('Start a detox')}>
        <UsageAccessNotice what={tr('your usual day, to set your goal')} />
      </SettingsScreen>
    );
  }

  const step = (delta: number) => usual && setGoal((g) => clampGoal(g + delta, usual));

  return (
    <SettingsScreen
      backLabel={tr('Back')}
      title={tr('Start a detox')}
      help="detox"
      subtitle={tr('Seven days with your friends, each on your own goal. Cut down, don’t stop: that is what lasts.')}
    >
      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>{tr('Your goal')}</Text>
        {usual === null ? null : usual === 0 ? (
          <Text style={[t.body, { color: c.textSecondary }]}>{tr('Your phone has no usual day yet. Come back after a few days of use.')}</Text>
        ) : (
          <>
            <Text style={[t.body, { color: c.textSecondary }]}>
              {tr('Usually {usual} a day', { usual: formatDuration(usual) })} →{' '}
              <Text style={{ color: c.accent, fontWeight: '700' }}>{tr('your goal {goal}', { goal: formatDuration(goal) })}</Text>
            </Text>
            <View style={styles.stepper}>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('15 minutes less')} onPress={() => step(-15)} style={[styles.round, { borderColor: c.glassBorder }]}>
                <Text style={[t.title, { color: c.textPrimary }]}>−</Text>
              </Pressable>
              <Text accessibilityLiveRegion="polite" style={[t.numeric, { fontSize: 34, color: c.textPrimary }]}>{formatDuration(goal)}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('15 minutes more')} onPress={() => step(15)} style={[styles.round, { borderColor: c.glassBorder }]}>
                <Text style={[t.title, { color: c.textPrimary }]}>+</Text>
              </Pressable>
            </View>
            <Text style={[t.caption, { color: c.textMuted }]}>{tr('An hour less than usual is a goal that lasts. Never above your usual day.')}</Text>
          </>
        )}
      </GlassCard>

      <GlassCard style={styles.card}>
        <DetoxField label={tr('Your league’s name')} value={leagueName} onChange={setLeagueName} placeholder={name ? tr('{name}’s league', { name }) : tr('Exam crew')} max={32} />
        <DetoxField label={tr('Your name in the league')} value={name} onChange={setName} placeholder={tr('Sanne')} max={24} />
        <DetoxField label={tr('Why I’m in (optional, only your league sees it)')} value={why} onChange={setWhy} placeholder={tr('More sleep before my exams')} max={80} />
        <DetoxField label={tr('Your age (16+)')} value={age} onChange={(v) => setAge(v.replace(/\D/g, '').slice(0, 3))} placeholder="19" keyboard="number-pad" max={3} />
      </GlassCard>

      <View style={styles.privacy}>
        <Icon name="lock" size={16} color={c.textSecondary} />
        <Text style={[t.caption, { flex: 1, color: c.textSecondary }]}>
          {tr('Your league never sees minutes or apps. Only whether you kept your own goal.')}
        </Text>
      </View>

      {error ? <Text style={[t.caption, { color: c.amber }]}>{error}</Text> : null}
      <PrimaryButton label={busy ? tr('One moment…') : tr('Next: your toolkit')} disabled={!ready || busy} onPress={() => void start()} />
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  privacy: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
});
