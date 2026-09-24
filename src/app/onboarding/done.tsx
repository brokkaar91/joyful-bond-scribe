import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassButton, GlassCard, OnboardingStep, Segmented } from '@/components';
import { FIRMNESS_META, type Firmness } from '@/lib/firmness';
import { formatBudgetLabel } from '@/lib/format';
import { registerNudgeActions, scheduleWeeklyReport } from '@/services/notifications';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';

/**
 * O5 — Done, with O4c (firmness) folded in.
 *
 * The design README lists O4c and O4d as not-yet-designed, so firmness reuses
 * the segmented control here and the circle invite is offered from Settings
 * rather than interrupting a first run.
 */
export default function Done() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const usage = useUsage();
  const [firmness, setFirmness] = useState<Firmness>('balanced');

  const selected = usage.apps.filter((a) => a.selected);
  const scrollApps = selected.filter((a) => a.category === 'scroll');
  const aiApps = selected.filter((a) => a.category === 'ai');

  async function finish(tryPause: boolean) {
    await settings.setFirmness('scroll', firmness);
    await settings.completeOnboarding();
    await registerNudgeActions();
    await scheduleWeeklyReport();
    await syncNativeWatchLists();
    router.replace(tryPause ? '/settings/try-pause' : '/(tabs)/today');
  }

  const rows = [
    { label: 'Pause on', value: scrollApps.map((a) => a.label).join(', ') || 'Nothing yet' },
    { label: 'Think first on', value: aiApps.map((a) => a.label).join(', ') || 'Nothing yet' },
    {
      label: 'Daily budget',
      value: settings.budgetMin === 0 ? 'Measuring first' : formatBudgetLabel(settings.budgetMin),
    },
    { label: 'You want back', value: settings.reaches.join(', ') || 'Not chosen yet' },
  ];

  return (
    <OnboardingStep
      step={7}
      title="You've made room."
      subtitle="Here's your setup. You can change anything later."
      ctaLabel="Try a pause now"
      onContinue={() => void finish(true)}
    >
      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>How firm should Screenlimit be?</Text>
        <Segmented
          options={(['gentle', 'balanced', 'strict'] as Firmness[]).map((f) => ({
            value: f,
            label: FIRMNESS_META[f].label,
          }))}
          value={firmness}
          onChange={setFirmness}
        />
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {FIRMNESS_META[firmness].description}
        </Text>
      </GlassCard>

      <GlassCard style={styles.card}>
        {rows.map((r) => (
          <View key={r.label} style={styles.row}>
            <Text style={[t.caption, { color: c.textMuted }]}>{r.label}</Text>
            <Text style={[t.bodyMedium, styles.value, { color: c.textPrimary }]}>{r.value}</Text>
          </View>
        ))}
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.heading, { color: c.textPrimary }]}>The lab starts today.</Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          Over the next 2 weeks, Screenlimit tries a few kinds of pause and learns which one works
          for you. All on your phone.
        </Text>
      </GlassCard>

      <GlassButton label="Go to Today" onPress={() => void finish(false)} />
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.base },
  value: { flex: 1, textAlign: 'right' },
});
