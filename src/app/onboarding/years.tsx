import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Bubble, OnboardingStep, Reveal, YearsGrid, useIntro } from '@/components';
import { PROJECTION_END_AGE } from '@/config/constants';
import { formatDecimal } from '@/lib/format';
import { STEP } from '@/lib/onboardingSteps';
import { formatYears, yearsLost } from '@/lib/years';
import { useMeasured } from '@/store/onboarding';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';
import { Turtle } from '@/turtle';

/**
 * Your life in years: one square per year until 80, and the ones your phone gets
 * at this pace turn coral, one by one. The key formula
 * (CLAUDE.md): hours a day × (80 − age) ÷ 16 waking hours. Never to shame:
 * to show what is worth winning back.
 */
export default function YearsStep() {
  const { c, t } = useTheme();
  const measured = useMeasured();
  const age = useSettings((s) => s.age);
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
      onContinue={() => router.push('/onboarding/moves')}
      footnote={tr('How we count: {hours} h a day × (80 − {age}) ÷ 16 waking hours, from age {age} (change it in Settings). Calls, maps and messages count too — not all screen time is wasted.', { hours: formatDecimal(daily / 60), age })}
    >
      <YearsGrid total={total} phone={years} delay={500} />
      <View style={styles.ends}>
        <Text style={[t.caption, { color: c.textMuted }]}>{tr('You, {age}', { age })}</Text>
        <Text style={[t.caption, { color: c.textMuted }]}>80</Text>
      </View>
      <Reveal play={play} delay={500 + Math.ceil(years) * 110 + 300}>
        <View style={styles.speaker}>
          <Turtle pose="hello" height={104} move="idle" />
          <Bubble tail="left" at={38} style={{ flex: 1 }}>
            <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('Not to make you feel bad. This is what we’re going to win back!')}</Text>
          </Bubble>
        </View>
      </Reveal>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  speaker: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -space.sm },
});
