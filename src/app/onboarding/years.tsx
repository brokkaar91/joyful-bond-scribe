import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, OnboardingStep, SelectPill } from '@/components';
import { formatMinutes } from '@/lib/format';
import { AGE_RANGES, formatYears, yearsLost, yearsWonBack } from '@/lib/years';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';

/**
 * O4b — If nothing changes.
 *
 * Honest by design: the number is built from the phone's OWN 7-day average, the
 * assumptions are printed underneath, and it is always paired with what the
 * user can win back. Never a scare screen on its own.
 */
export default function Years() {
  const { c, t } = useTheme();
  const setAge = useSettings((s) => s.setAge);
  const dailyAverage = useUsage((s) => s.dailyAverage7d);
  const [rangeIndex, setRangeIndex] = useState(1);

  const range = AGE_RANGES[rangeIndex] ?? AGE_RANGES[1]!;
  const dailyHours = dailyAverage / 60;
  const lost = yearsLost(dailyHours, range.age);

  const wins = [
    { label: '−30 min a day', years: yearsWonBack(0.5, range.age) },
    { label: '−1 hour a day', years: yearsWonBack(1, range.age) },
    { label: '−2 hours a day', years: yearsWonBack(2, range.age) },
  ];

  const hasData = dailyAverage > 0;

  return (
    <OnboardingStep
      step={7}
      title="If nothing changes…"
      subtitle={
        hasData
          ? `Your phone right now: ${formatMinutes(dailyAverage)} a day, measured on this phone over the last 7 days.`
          : 'We have not measured a full week yet. Come back in a few days and this fills in with your own numbers.'
      }
      ctaLabel="Let's win some back"
      onContinue={() => {
        void setAge(range.age);
        router.push('/onboarding/done');
      }}
      footnote="Estimate: your 7-day average, 16 waking hours a day, until age 80. Not all screen time is wasted: calls, maps and messages count too."
    >
      <View style={styles.pills}>
        {AGE_RANGES.map((r, i) => (
          <SelectPill
            key={r.label}
            label={r.label}
            selected={i === rangeIndex}
            onPress={() => setRangeIndex(i)}
          />
        ))}
      </View>

      {hasData ? (
        <GlassCard style={styles.hero}>
          <Text style={[t.label, { color: c.textMuted }]}>By age 80, on your phone</Text>
          <Text style={[t.display, { color: c.textPrimary }]}>{formatYears(lost)} years</Text>
          <Text style={[t.body, { color: c.textSecondary }]}>
            of your waking life. That&apos;s more than most people spend in school.
          </Text>
        </GlassCard>
      ) : null}

      <GlassCard style={styles.hero}>
        <Text style={[t.label, { color: c.textMuted }]}>The good news: you can win it back</Text>
        {wins.map((w) => (
          <View key={w.label} style={styles.winRow}>
            <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{w.label}</Text>
            <Text style={[t.bodyMedium, { color: c.accentViolet }]}>
              +{formatYears(w.years)} years
            </Text>
          </View>
        ))}
      </GlassCard>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  hero: { gap: space.sm },
  winRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
