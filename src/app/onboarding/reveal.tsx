import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AppIcon, Bar, GlassCard, OnboardingStep, Reveal, useCountUp, useIntro } from '@/components';
import { APP_NAME } from '@/config/brand';
import { appName } from '@/lib/appName';
import { formatClock, formatDuration } from '@/lib/format';
import { STEP } from '@/lib/onboardingSteps';
import { useAppIcons } from '@/store/icons';
import { useMeasured } from '@/store/onboarding';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';
import { Thing, Turtle } from '@/turtle';

/**
 * The reveal: what the phone itself says. A day's average counting up,
 * the three apps that take most with how often they were opened yesterday,
 * and how late one was still open last night. All read from Android's own log
 * on this phone; nothing estimated.
 */
export default function RevealStep() {
  const { c, t } = useTheme();
  const labels = useAppIcons((s) => s.labels);
  const measured = useMeasured();
  const play = useIntro();

  const daily = measured?.daily ?? 0;
  const hasData = !!measured && measured.days > 0 && daily > 0;
  const shown = useCountUp(Math.round(daily), play && hasData, 200, 1300);
  const top = (measured?.top ?? []).slice(0, 3);
  const max = Math.max(1, ...top.map((a) => a.minutes));
  const late = measured?.lastNight ?? null;

  if (!measured) {
    return (
      <OnboardingStep step={STEP.reveal} title={tr('Reading your phone…')} subtitle={tr('From Android’s own screen-time log, on this phone.')} onContinue={() => undefined} ctaDisabled>
        <View style={styles.center}>
          <Turtle pose="read" height={170} move="idle" />
          <ActivityIndicator color={c.accent} />
        </View>
      </OnboardingStep>
    );
  }

  if (!hasData) {
    return (
      <OnboardingStep
        step={STEP.reveal}
        title={tr('Nothing to measure yet')}
        subtitle={tr('This phone has no screen-time history yet. {app} measures from today, so your numbers will be real ones.', { app: APP_NAME })}
        onContinue={() => router.push('/onboarding/moves')}
      >
        <View style={styles.center}>
          <Turtle pose="hello" height={190} move="hop" />
        </View>
      </OnboardingStep>
    );
  }

  return (
    <OnboardingStep
      step={STEP.reveal}
      title={tr('Your last {n} days', { n: measured.days })}
      ctaLabel={tr('What does that add up to?')}
      onContinue={() => router.push('/onboarding/years')}
    >
      <View style={styles.hero}>
        <View style={{ flex: 1 }}>
          <Text accessibilityLabel={tr('{time} a day', { time: formatDuration(daily) })} numberOfLines={1} adjustsFontSizeToFit style={[t.numeric, { fontSize: 54, lineHeight: 60, color: c.textPrimary }]}>
            {formatDuration(shown)}
          </Text>
          <Text style={[t.bodyMedium, { color: c.textSecondary }]}>
            {top.length > 0 ? tr('a day on your phone. Most of it here:') : tr('a day on your phone.')}
          </Text>
        </View>
        <Turtle pose="oops" height={112} move="hop" delay={900} />
      </View>

      {top.length > 0 ? (
        <GlassCard style={styles.card}>
          {top.map((a, i) => {
            const label = appName(a.pkg, labels[a.pkg]);
            return (
              <Reveal key={a.pkg} play={play} delay={900 + i * 250} style={styles.app}>
                <View style={styles.row}>
                  <AppIcon packageName={a.pkg} label={label} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{label}</Text>
                    {a.opensYesterday > 0 ? (
                      <Text style={[t.caption, { color: c.textMuted }]}>
                        {trCount(a.opensYesterday, 'opened once yesterday', 'opened {n}× yesterday')}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{formatDuration(a.minutes)}</Text>
                </View>
                <Bar share={a.minutes / max} height={13} color={c.coral} delay={1100 + i * 250} />
              </Reveal>
            );
          })}
        </GlassCard>
      ) : null}

      {late ? (
        <Reveal play={play} delay={2000}>
          <GlassCard style={[styles.row, { padding: space.md, backgroundColor: c.skyTint, borderColor: c.skyBorder }]}>
            <Thing name="moon" size={38} />
            <Text style={[t.bodyMedium, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>
              {tr('Last night you were on {app} until {time}.', { app: appName(late.pkg, labels[late.pkg]), time: formatClock(new Date(late.end)) })}
            </Text>
          </GlassCard>
        </Reveal>
      ) : null}
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: space.lg, paddingVertical: space.lg },
  hero: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  card: { gap: space.md, padding: space.base },
  app: { gap: 7 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
