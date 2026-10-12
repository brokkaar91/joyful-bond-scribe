import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { OnboardingStep, Reveal, SelectPill, YearsGrid, useIntro } from '@/components';
import { PROJECTION_END_AGE } from '@/config/constants';
import { formatDecimal } from '@/lib/format';
import { STEP } from '@/lib/onboardingSteps';
import { AGE_RANGES, formatYears, yearsLost } from '@/lib/years';
import { useMeasured } from '@/store/onboarding';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * NO4 — your life in years: one square per year until 80, and the ones your
 * phone gets at this pace turning amber, one by one. The key formula
 * (CLAUDE.md): hours a day × (80 − age) ÷ 16 waking hours. Never to shame:
 * to show what is worth winning back. The age is the person's own (v1: five
 * ranges, 22–25 already chosen), saved for the timers step and Settings.
 */
export default function YearsStep() {
  const { c, t } = useTheme();
  const measured = useMeasured();
  const age = useSettings((s) => s.age);
  const setAge = useSettings((s) => s.setAge);
  const range = AGE_RANGES.find((r) => r.age === age)?.label ?? String(age);
  const play = useIntro();
  const daily = measured?.daily ?? 0;
  const years = yearsLost(daily / 60, age);
  const total = Math.max(1, PROJECTION_END_AGE - age);

  return (
    <OnboardingStep
      step={STEP.years}
      title={tr('That’s {years} years', { years: formatYears(years) })}
      subtitle={tr('Of your waking life, until you’re 80, at this pace. Every square is a year.')}
      ctaLabel={tr('Show me how')}
      onContinue={() => router.push('/onboarding/feel')}
      footnote={tr('How we count: {hours} h a day × (80 − {age}) ÷ 16 waking hours. Calls, maps and messages count too — not all screen time is wasted.', { hours: formatDecimal(daily / 60), age })}
    >
      <View style={styles.ages}>
        <Text nativeID="age-label" style={[t.label, { color: c.textMuted }]}>{tr('How old are you?')}</Text>
        <View style={styles.pills} accessibilityLabelledBy="age-label">
          {AGE_RANGES.map((r) => (
            <SelectPill key={r.label} label={r.label} selected={age === r.age} onPress={() => void setAge(r.age)} style={styles.pill} />
          ))}
        </View>
      </View>
      <YearsGrid total={total} amber={years} delay={500} />
      <View style={styles.ends}>
        <Text style={[t.caption, { color: c.textMuted }]}>{tr('You, {age}', { age: range })}</Text>
        <Text style={[t.caption, { color: c.textMuted }]}>80</Text>
      </View>
      <Reveal play={play} delay={500 + Math.ceil(years) * 110 + 300}>
        <Text style={[t.body, { color: c.textSecondary }]}>{tr('Not to make you feel bad. To show what’s worth winning back.')}</Text>
      </Reveal>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -space.sm },
  ages: { gap: space.sm },
  // One row of five, as on the canvas (V3).
  pills: { flexDirection: 'row', gap: 6 },
  pill: { flex: 1, paddingHorizontal: 0, minWidth: 0 },
});
