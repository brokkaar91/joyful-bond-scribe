import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, OnboardingStep, SelectPill } from '@/components';
import { formatMinutes } from '@/lib/format';
import { winBackOptions } from '@/lib/usage';
import { AGE_RANGES, formatYears, yearsLost, yearsWonBack } from '@/lib/years';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';

/**
 * O4b — If nothing changes.
 *
 * Every number here comes from the baseline the apps screen just measured from
 * Android's own log — the same figures, not a second, separate count. Before,
 * this screen read the app's own database, which is empty on install, so it
 * could never agree with the apps screen.
 *
 * The win-back options are capped at what the chosen apps actually take: a
 * "−2 hours a day" offered to someone using them for 40 minutes is the kind of
 * number that makes the whole screen untrustworthy.
 */
export default function Years() {
  const { c, t } = useTheme();
  const setAge = useSettings((s) => s.setAge);
  const baseline = useSettings((s) => s.baseline);
  const apps = useUsage((s) => s.apps);
  const [rangeIndex, setRangeIndex] = useState(1);

  const range = AGE_RANGES[rangeIndex] ?? AGE_RANGES[1]!;
  const phoneDaily = baseline?.phoneDailyMinutes ?? 0;
  const chosenDaily = apps
    .filter((a) => a.selected)
    .reduce((sum, a) => sum + (baseline?.perAppDailyMinutes[a.package] ?? 0), 0);
  const days = baseline?.daysMeasured ?? 0;
  const hasData = days > 0 && phoneDaily > 0;

  const lost = yearsLost(phoneDaily / 60, range.age);
  const wins = winBackOptions(chosenDaily).map((minutes) => ({
    minutes,
    years: yearsWonBack(minutes / 60, range.age),
  }));

  return (
    <OnboardingStep
      step={7}
      title="If nothing changes…"
      subtitle={
        hasData
          ? `Your phone right now: ${formatMinutes(phoneDaily)} a day, measured on this phone over the last ${days} full ${days === 1 ? 'day' : 'days'}.`
          : 'There is no screen-time history on this phone yet, so there is nothing honest to project. PauseLoop8 will measure your first week.'
      }
      ctaLabel="Let's win some back"
      onContinue={() => {
        void setAge(range.age);
        router.push('/onboarding/done');
      }}
      footnote="Estimate: your daily average, 16 waking hours a day, until age 80. Not all screen time is wasted: calls, maps and messages count too."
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
            of your waking life, at {formatMinutes(phoneDaily)} a day.
          </Text>
        </GlassCard>
      ) : null}

      {hasData && chosenDaily > 0 ? (
        <GlassCard style={styles.hero}>
          <Text style={[t.label, { color: c.textMuted }]}>The apps you picked</Text>
          <Text style={[t.body, { color: c.textPrimary }]}>
            {formatMinutes(chosenDaily)} of that, every day.
          </Text>
          {wins.length > 0 ? (
            <>
              <Text style={[t.label, { color: c.textMuted, marginTop: space.sm }]}>
                You can win it back
              </Text>
              {wins.map((w) => (
                <View key={w.minutes} style={styles.winRow}>
                  <Text style={[t.bodyMedium, { color: c.textPrimary }]}>
                    −{formatMinutes(w.minutes)} a day
                  </Text>
                  <Text style={[t.bodyMedium, { color: c.accentViolet }]}>
                    +{formatYears(w.years)} years
                  </Text>
                </View>
              ))}
            </>
          ) : null}
        </GlassCard>
      ) : null}
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  hero: { gap: space.sm },
  winRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
